from django.db import transaction
from django.db.models import Count, Sum
from django.shortcuts import get_object_or_404 as get
from django.utils import timezone as tz
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import BasePermission
from rest_framework.response import Response as R
from . import operations as op, snapshots
from .models import (
    User,
    Branch,
    Department,
    Counter,
    Request,
    Booking,
    Activity,
    Complaint,
    Review,
)
from .staff import performance, period


class Super(BasePermission):
    def has_permission(self, r, view):
        return r.user.is_authenticated and r.user.is_active and r.user.is_superuser


@api_view(["GET"])
@permission_classes([Super])
def overview(r):
    start, end = period(
        op.date(r.GET.get("day", tz.localdate().isoformat())),
        r.GET.get("span", "month"),
    )
    q = Booking.objects.filter(status="served", appointment_date__range=(start, end))
    stats = (
        q.values("service__branch__name", "department_name")
        .annotate(count=Count("pk"), fees=Sum("fee_charged"))
        .order_by("-fees")
    )
    policy = op.config()
    return R(
        dict(
            users=list(
                User.objects.values(
                    "id",
                    "username",
                    "email",
                    "is_active",
                    "is_superuser",
                    "counter__counter_name",
                    "counter__branch__name",
                ).order_by("username")
            ),
            requests=list(
                Request.objects.filter(status="pending").values(
                    "id", "user__username", "department", "counter_name"
                )
            ),
            branches=list(Branch.objects.values()),
            departments=list(Department.objects.values()),
            complaints=list(
                Complaint.objects.order_by("-id").values(
                    "id", "user__username", "message", "reply", "status", "created"
                )
            ),
            activity=list(Activity.objects.order_by("-id").values()[:300]),
            policy=dict(
                approval=policy.approval,
                offer_minutes=policy.offer_minutes,
                notify_ahead=policy.notify_ahead,
            ),
            backups=snapshots.catalog(),
            revenue=list(stats),
            start=start,
            end=end,
            performance=[
                performance(c, start, end)
                for c in Counter.objects.select_related("branch", "user")
            ],
            reviews=list(
                Review.objects.values(
                    "booking__service_name", "stars", "comment"
                ).order_by("-id")[:50]
            ),
        )
    )


@api_view(["POST"])
@permission_classes([Super])
def control(r, action):
    a = r.data
    u = r.user
    if action == "backup":
        name = snapshots.snapshot()
        op.audit(u, "Created " + name)
        return R({"message": "Saved " + name})
    if action == "restore":
        op.check(
            a.get("confirm") == "RESTORE"
            and isinstance(a.get("password"), str)
            and u.check_password(a["password"]),
            "Confirm with the administrator password and RESTORE.",
        )
        name = snapshots.restore(a.get("name"))
        op.audit(u, "Restored " + a["name"] + " • recovery " + name)
        return R({"message": "Restored. Sign in again."})
    with transaction.atomic():
        msg = action
        if action == "policy":
            p = op.config()
            p.approval = a.get("approval") is True
            p.notify_ahead = op.number(a.get("notify_ahead"), 0, 20)
            p.offer_minutes = op.number(a.get("offer_minutes"), 1, 1440)
            p.save()
        elif action == "account":
            target = get(User, pk=op.number(a.get("id")), is_superuser=False)
            if target.is_active and hasattr(target, "counter"):
                op.check(
                    target.counter.state == "offline"
                    and not Booking.objects.filter(
                        assigned=target.counter,
                        status__in=["serving", "checked_in", "booked"],
                    ).exists(),
                    "End the shift and transfer active tickets first.",
                )
            target.is_active = not target.is_active
            target.save(update_fields=["is_active"])
            msg = ("Enabled " if target.is_active else "Disabled ") + target.username
        elif action in ("approve", "deny"):
            req = get(Request, pk=op.number(a.get("id")), status="pending")
            if action == "approve":
                branch = get(Branch, pk=op.number(a.get("branch")), enabled=True)
                get(Department, name=req.department, enabled=True)
                op.check(not hasattr(req.user, "counter"), "Account already assigned.")
                Counter.objects.create(
                    user=req.user,
                    branch=branch,
                    department=req.department,
                    counter_name=op.text(a.get("name") or req.counter_name, 120),
                )
                req.status = "approved"
            else:
                req.status = "declined"
            req.save()
            msg = f"Staff access {req.status} for {req.user.username}"
            op.notify(
                req.user,
                "Staff access " + req.status + ". Sign in again to refresh your role.",
            )
        elif action in ("branch", "department"):
            cls = Branch if action == "branch" else Department
            field = "address" if cls == Branch else "description"
            if a.get("id"):
                obj = get(cls, pk=op.number(a["id"]))
                if "enabled" in a:
                    if not a["enabled"]:
                        criteria = (
                            {"branch": obj}
                            if cls == Branch
                            else {"department": obj.name}
                        )
                        op.check(
                            not Counter.objects.filter(**criteria)
                            .exclude(state="offline")
                            .exists(),
                            "Close counters before disabling.",
                        )
                        op.check(
                            not Booking.objects.filter(
                                service__in=op.Service.objects.filter(**criteria),
                                status__in=["booked", "checked_in", "serving"],
                                appointment_date__gte=tz.localdate(),
                            ).exists(),
                            "Resolve future bookings first.",
                        )
                    obj.enabled = a["enabled"] is True
                else:
                    setattr(obj, field, op.text(a.get("info"), 240))
                obj.save()
            else:
                name = op.text(a.get("name"), 90)
                op.check(
                    not cls.objects.filter(name__iexact=name).exists(),
                    "Name already exists.",
                )
                obj = cls.objects.create(
                    name=name,
                    **{field: op.text(a["info"], 240) if a.get("info") else ""},
                )
            msg = f"{action} updated • {obj.name}"
        elif action == "reply":
            item = get(Complaint, pk=op.number(a.get("id")))
            item.reply = op.text(a.get("reply"), 600)
            item.status = "resolved" if a.get("resolved") else "in progress"
            item.save()
            op.notify(
                item.user,
                f"Complaint #{item.pk} • {item.status}. See My desk for the reply.",
            )
            msg = f"Complaint #{item.pk} • {item.status}"
        else:
            return R(status=404)
        op.audit(u, msg)
    return R({"message": "Changes saved"})
