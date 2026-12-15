import re
from collections import Counter as Counts
from datetime import timedelta
from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404 as get
from django.utils import timezone as tz
from rest_framework import serializers as s
from rest_framework.decorators import (
    api_view,
    permission_classes,
    authentication_classes,
)
from rest_framework.permissions import AllowAny, BasePermission
from rest_framework.response import Response as R
from rest_framework.pagination import PageNumberPagination
from rest_framework_simplejwt.tokens import RefreshToken, TokenError
from .models import Contact, User, Service, Booking
from .catalog import TIME_SLOTS
from .models import Request, Department
from . import operations as op


class Staff(BasePermission):
    def has_permission(self, request, view):
        return (
            hasattr(request.user, "counter")
            and request.user.counter.branch.enabled
            and Department.objects.filter(
                name=request.user.counter.department, enabled=True
            ).exists()
        )


def profile_data(u):
    c = getattr(u, "counter", None)
    return dict(
        id=u.pk,
        username=u.username,
        email=u.email,
        phone=getattr(getattr(u, "contact", None), "phone", ""),
        user_type="staff" if c else "citizen",
        is_staff_member=bool(c),
        is_superuser=u.is_superuser,
        branch=c.branch.name if c else None,
        staff_request=getattr(getattr(u, "request", None), "status", None),
        counter_name=c.counter_name if c else None,
        department=c.department if c else None,
    )


class Registration(s.ModelSerializer):
    password = s.CharField(min_length=8, write_only=True, trim_whitespace=False)
    email = s.EmailField()

    class Meta:
        model = User
        fields = ["username", "email", "password"]

    def validate_username(self, v):
        if len(v) < 3 or User.objects.filter(username__iexact=v).exists():
            raise s.ValidationError(
                "Use a unique username of at least three characters."
            )
        return v

    def validate_email(self, v):
        if User.objects.filter(email__iexact=v).exists():
            raise s.ValidationError("Email already registered.")
        return v


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
@transaction.atomic
def register(r):
    staff = r.data.get("role") == "staff" or r.data.get("is_staff_member") is True
    if (
        staff
        and not Department.objects.filter(
            enabled=True, name=r.data.get("department", "")
        ).exists()
    ):
        return R({"detail": "Select a valid department for review."}, 403)
    form = Registration(data=r.data)
    form.is_valid(raise_exception=True)
    if (
        "confirm_password" in r.data
        and r.data["confirm_password"] != r.data["password"]
    ):
        return R({"confirm_password": ["Passwords do not match."]}, 400)
    phone = s.CharField(max_length=24, allow_blank=True).run_validation(
        r.data.get("phone", "")
    )
    user = User.objects.create_user(**form.validated_data)
    if staff:
        Request.objects.create(
            user=user,
            department=r.data["department"],
            counter_name=op.text(r.data.get("counter_name") or user.username, 120),
        )
    if phone:
        Contact.objects.create(user=user, phone=phone)
    return R(profile_data(user), 201)


@api_view(["GET"])
def profile(r):
    return R(profile_data(r.user))


@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def logout(r):
    if r.data.get("refresh"):
        try:
            RefreshToken(str(r.data["refresh"])).blacklist()
        except TokenError:
            pass
    return R(status=204)


@api_view(["GET"])
@permission_classes([AllowAny])
def departments(r):
    return R(
        Department.objects.filter(enabled=True).values("id", "name", "description")
    )


class ServiceForm(s.ModelSerializer):
    branch_name = s.CharField(source="branch.name", read_only=True)

    class Meta:
        model = Service
        exclude = ["fans"]
        read_only_fields = ["counter_name", "department", "is_active", "branch"]


def public(x):
    data = ServiceForm(x).data
    data["imageUrl"] = data.pop("image_url")
    data.pop("is_active")
    return data


def page(r, q, serialize, size=12):
    p = PageNumberPagination()
    p.page_size = size
    p.page_size_query_param = "page_size"
    p.max_page_size = 100
    response = p.get_paginated_response(
        [serialize(x) for x in p.paginate_queryset(q, r)]
    )
    response.data["total_pages"] = p.page.paginator.num_pages
    return response


def visible(r):
    q = op.available_services()
    return q if r.user.is_authenticated else q.filter(is_priority=False)


def day(r):
    return s.DateField().run_validation(r.GET.get("date", tz.localdate().isoformat()))


@api_view(["GET"])
@permission_classes([AllowAny])
@transaction.atomic
def services(r, pk=None, availability=False):
    q = visible(r)
    if pk:
        x = get(q, pk=pk)
        if not availability:
            return R(public(x))
        d = day(r)
        op.refresh_wait()
        counts = op.occupied(x, d)
        opened = op.schedule(x, d)
        rows = []
        for t in TIME_SLOTS:
            left = max(0, x.capacity_per_slot - counts[t]) if t in opened else 0
            rows.append(
                dict(
                    time_slot=t,
                    capacity=x.capacity_per_slot,
                    booked_count=counts[t],
                    remaining_seats=left,
                    is_available=left > 0,
                    closed=t not in opened,
                    expired=op.expired(d, t),
                )
            )
        return R(rows)
    a = r.GET
    if a.get("branch"):
        q = q.filter(branch_id=op.number(a["branch"]))
    term = a.get("search", "").strip()
    if term:
        q = q.filter(
            Q(name__icontains=term)
            | Q(description__icontains=term)
            | Q(department__icontains=term)
            | Q(category__icontains=term)
        )
    for k in ["category", "department", "service_mode"]:
        if a.get(k):
            q = q.filter(**{k + "__iexact": a[k]})
    if a.get("is_priority") in ["true", "false"]:
        q = q.filter(is_priority=a["is_priority"] == "true")
    if a.get("min_rating"):
        q = q.filter(rating__gte=s.DecimalField(5, 3).run_validation(a["min_rating"]))
    order = a.get("ordering")
    return page(
        r,
        q.order_by(
            (
                order
                if order
                in ["fee", "-fee", "-rating", "duration_minutes", "name", "-name"]
                else "id"
            ),
            "id",
        ),
        public,
    )


@api_view(["GET", "POST", "PUT", "PATCH", "DELETE"])
@permission_classes([Staff])
def manage(r, pk=None):
    if r.method != "GET":
        return R({"detail": "Only administrators can manage services."}, status=403)
    c = r.user.counter
    q = Service.objects.filter(department=c.department, branch=c.branch, is_active=True)
    if not pk and r.method == "GET":
        return page(r, q.order_by("-id"), lambda x: ServiceForm(x).data, 100)
    if (pk and r.method == "POST") or (not pk and r.method != "POST"):
        return R(status=405)
    x = get(q, pk=pk) if pk else None
    if r.method == "GET":
        return R(ServiceForm(x).data)
    if r.method == "DELETE":
        op.audit(r.user, f"Withdraw service #{x.pk}")
        x.is_active = False
        x.save(update_fields=["is_active"])
        return R(status=204)
    if r.data.get("department", c.department) != c.department:
        return R({"department": ["Select your own department."]}, 400)
    form = ServiceForm(x, data=r.data, partial=r.method == "PATCH")
    form.is_valid(raise_exception=True)
    form.save(department=c.department, branch=c.branch, counter_name=c.counter_name)
    op.audit(r.user, f"{r.method} service #{form.instance.pk}")
    return R(form.data, 200 if pk else 201)


class Ticket(s.ModelSerializer):
    visitor_name = s.CharField(min_length=2, max_length=120)

    class Meta:
        model = Booking
        fields = [
            "id",
            "service",
            "appointment_date",
            "time_slot",
            "visitor_name",
            "visitor_phone",
            "notes",
            "token_number",
            "can_cancel",
            "service_name",
            "department_name",
            "fee_charged",
            "status",
            "created_at",
            "approval",
            "reason",
        ]
        read_only_fields = [
            "service_name",
            "department_name",
            "fee_charged",
            "status",
            "approval",
            "reason",
        ]

    def validate_visitor_phone(self, v):
        if not re.fullmatch(r"(?:\+91)?[0-9]{10}", re.sub(r"[\s()-]", "", v)):
            raise s.ValidationError("Use a ten-digit phone number.")
        return v

    def validate_appointment_date(self, d):
        if d < tz.localdate():
            raise s.ValidationError("Choose today or a future date.")
        return d


NEXT = {"booked": "checked_in", "checked_in": "serving", "serving": "served"}


def by_slot(b):
    return TIME_SLOTS.index(b.time_slot), b.pk


@api_view(["GET", "POST"])
@transaction.atomic
def bookings(r):
    if r.method == "GET":
        q = Booking.objects.filter(user=r.user, walkin=False).order_by("-id")
        if r.GET.get("status"):
            q = q.filter(status=r.GET["status"])
        term = r.GET.get("search", "").lower()
        if term:
            q = [
                b
                for b in q
                if term
                in f"{b.token_number} {b.service_name} {b.department_name}".lower()
            ]
        return page(r, q, lambda b: Ticket(b).data, 20)
    f = Ticket(data=r.data)
    f.is_valid(raise_exception=True)
    a = f.validated_data
    x = a["service"]
    if not x.is_active:
        return R({"service": ["Inactive service."]}, 400)
    d, t = a["appointment_date"], a["time_slot"]
    if not op.reserve(x, d, t):
        return R({"detail": "Slot full. Join the waitlist in My desk."}, 409)
    b = op.place(
        r.user, x, d, t, a["visitor_name"], a["visitor_phone"], a.get("notes", "")
    )
    return R(Ticket(b).data, 201)


@api_view(["POST"])
@transaction.atomic
def cancel(r, pk):
    b = get(Booking, user=r.user, pk=pk, walkin=False)
    if not b.can_cancel:
        return R({"detail": "Cannot cancel this booking."}, 400)
    b.status = "cancelled"
    b.save()
    from .wallet import refund
    refund(b)
    op.promote(b.service, b.appointment_date, b.time_slot)
    op.alerts(b)
    return R(Ticket(b).data)


@api_view(["GET"])
def detail(r, pk):
    access = Q(user=r.user, walkin=False)
    if Staff().has_permission(r, None):
        access |= Q(pk__in=op.mine(r.user.counter))
    b = get(Booking.objects.filter(access), pk=pk)
    active = op.line(b)
    n = active.index(b) if b in active else 0
    return R(
        dict(
            Ticket(b).data,
            queue_position=(
                (0 if b.status == "serving" else n + 1) if b in active else None
            ),
            people_ahead=n,
            now_serving_token=(
                active[0].token_number
                if active and active[0].status == "serving"
                else None
            ),
            estimated_wait_minutes=n * b.service.duration_minutes,
            last_updated=tz.now(),
            counter_name=(
                b.assigned.counter_name if b.assigned else b.service.counter_name
            ),
        )
    )


def row(b):
    nxt = NEXT.get(b.status) if b.approval == "approved" else None
    return dict(
        id=b.id,
        token_number=b.token_number,
        visitor_name=b.visitor_name,
        visitor_phone=b.visitor_phone,
        service_name=b.service_name,
        appointment_time=b.time_slot,
        approval=b.approval,
        emergency=b.emergency,
        status=b.status,
        next_status=nxt,
        allowed_actions=[nxt, "no_show"] if nxt else [],
        notes=b.notes,
    )


@api_view(["GET"])
@permission_classes([Staff])
def queue(r):
    return R(
        [
            row(b)
            for b in sorted(
                op.mine(r.user.counter).filter(appointment_date=day(r)),
                key=op.order,
            )
        ]
    )


@api_view(["POST"])
@permission_classes([Staff])
@transaction.atomic
def advance(r, pk):
    c = r.user.counter
    b = get(op.mine(c), pk=pk)
    op.transition(c, b, r.data.get("status"))
    return R(row(b))


@api_view(["GET"])
@permission_classes([Staff])
def dashboard(r):
    c = r.user.counter
    today = tz.localdate()
    all_rows = list(op.local(c).select_related("service"))
    current = [b for b in all_rows if b.appointment_date == today]
    waiting = sorted([b for b in current if b.can_cancel], key=by_slot)

    def revenue(rows):
        return format(sum(b.fee_charged for b in rows if b.status == "served"), ".2f")

    counts = Counts(b.status for b in all_rows)
    kpis = dict(
        total_bookings=len(all_rows),
        today_bookings=len(current),
        waiting_count=len(waiting),
        serving_count=sum(b.status == "serving" for b in current),
        served_count=counts["served"],
        total_revenue=revenue(all_rows),
        avg_wait_minutes=round(
            sum(i * b.service.duration_minutes for i, b in enumerate(waiting, 1))
            / max(1, len(waiting))
        ),
    )
    trend = []
    for i in range(6, -1, -1):
        d = today - timedelta(days=i)
        rows = [b for b in all_rows if b.appointment_date == d]
        trend.append(
            dict(
                date=d,
                label=d.strftime("%a %d"),
                booked=len(rows),
                served=sum(b.status == "served" for b in rows),
            )
        )
    slots = [
        dict(time_slot=t, count=n)
        for t, n in Counts(b.time_slot for b in all_rows).most_common(5)
    ]
    top = []
    for key, n in Counts(b.service_id for b in all_rows).most_common(5):
        rows = [b for b in all_rows if b.service_id == key]
        top.append(
            dict(
                service_id=key,
                service_name=rows[0].service_name,
                count=n,
                revenue=revenue(rows),
            )
        )
    return R(
        dict(
            counter_name=c.counter_name,
            department=c.department,
            kpis=kpis,
            date=today,
            total_services=Service.objects.filter(
                department=c.department, branch=c.branch, is_active=True
            ).count(),
            total_bookings_today=len(current),
            waiting_now=len(waiting),
            currently_serving=kpis["serving_count"],
            served_today=sum(b.status == "served" for b in current),
            avg_wait_minutes=kpis["avg_wait_minutes"],
            revenue_today=revenue([b for b in current if b.status == "served"]),
            weekly_trend=trend,
            status_breakdown=[
                dict(status=k, count=counts[k])
                for k in [*NEXT, "served", "cancelled", "no_show"]
            ],
            busiest_slots=slots,
            busiest_services=top,
        )
    )
