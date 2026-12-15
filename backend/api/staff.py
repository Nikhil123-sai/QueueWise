import csv, io
from datetime import timedelta
from django.core import signing
from django.db import transaction
from django.shortcuts import get_object_or_404 as get
from django.utils import timezone as tz
from rest_framework import serializers as s
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response as R
from .models import Booking, Counter, Holiday, Hours, Shift
from .views import Ticket, Staff, day, row
from .citizen import file, docs
from . import operations as op
from .catalog import TIME_SLOTS


def period(d, span):
    if span == "week":
        start = d - timedelta(days=d.weekday())
        return start, start + timedelta(days=6)
    if span == "month":
        start = d.replace(day=1)
        return start, (start + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    return d, d


def performance(c, start, end):
    shifts = Shift.objects.filter(counter=c, start__date__range=[start, end])
    elapsed = breaks = 0
    for sh in shifts:
        elapsed += ((sh.end or tz.now()) - sh.start).total_seconds()
        breaks += sh.break_seconds + (
            (tz.now() - sh.pause).total_seconds() if sh.pause else 0
        )
    served = Booking.objects.filter(served_by=c, finished__date__range=[start, end])
    return dict(
        name=c.user.username,
        counter=c.counter_name,
        branch=c.branch.name,
        state=c.state,
        shifts=shifts.count(),
        active_minutes=int((elapsed - breaks) / 60),
        break_minutes=int(breaks / 60),
        served=served.count(),
        fees=sum(b.fee_charged for b in served),
    )


def scope(c):
    return dict(department=c.department, branch=c.branch)


def peers(c):
    return Counter.objects.filter(**scope(c), user__is_active=True)


def roster(c, d):
    return op.mine(c).filter(appointment_date=d).select_related("assigned", "service")


@api_view(["GET"])
@permission_classes([Staff])
def console(r):
    c = r.user.counter
    d = day(r)
    start, end = period(d, r.GET.get("span"))
    return R(
        dict(
            day=d,
            state=c.state,
            auto_call=c.auto_call,
            branch=c.branch.name,
            counter=c.counter_name,
            department=c.department,
            slots=TIME_SLOTS,
            services=list(
                op.available_services().filter(**scope(c)).values("id", "name")
            ),
            peers=list(
                peers(c)
                .exclude(pk=c.pk)
                .values("id", "counter_name", "state", "user__username")
            ),
            hours=list(Hours.objects.filter(**scope(c)).values()),
            holidays=list(Holiday.objects.filter(**scope(c)).order_by("day").values()),
            queue=[
                dict(
                    row(b),
                    assigned=b.assigned.counter_name if b.assigned else None,
                    documents=docs(b),
                    walkin=b.walkin,
                )
                for b in sorted(roster(c, d), key=op.order)
            ],
            pending_requests=[dict(row(b), appointment_date=b.appointment_date,
                assigned=b.assigned.counter_name if b.assigned else None,
                documents=docs(b), walkin=b.walkin)
                for b in op.mine(c).filter(status="booked", approval="pending")
                .select_related("assigned", "service").order_by("appointment_date", "pk")],
            performance=[performance(k, start, end) for k in peers(c)],
            attendance=list(
                Shift.objects.filter(counter=c, start__date__range=[start, end])
                .order_by("-pk")
                .values()
            ),
        )
    )


@api_view(["GET"])
@permission_classes([Staff])
def report(r):
    c = r.user.counter
    start, end = period(day(r), r.GET.get("span"))
    out = io.StringIO()
    w = csv.writer(out)

    def write(*values):
        w.writerow(
            [
                (
                    ("'" + str(x))
                    if str(x).lstrip().startswith(("=", "+", "-", "@"))
                    else x
                )
                for x in values
            ]
        )

    write("From", start, "Through", end, c.department, c.branch.name)
    write(
        "Date",
        "Token",
        "Service",
        "Slot",
        "Approval",
        "Status",
        "Counter",
        "Served fees (INR)",
        "Walk-in",
    )
    for b in (
        op.local(c)
        .filter(appointment_date__range=[start, end])
        .order_by("appointment_date", "pk")
    ):
        write(
            b.appointment_date,
            b.token_number,
            b.service_name,
            b.time_slot,
            b.approval,
            b.status,
            b.assigned.counter_name if b.assigned else "",
            b.fee_charged if b.status == "served" else 0,
            b.walkin,
        )
    for i, k in enumerate(peers(c)):
        stats = performance(k, start, end)
        if i == 0:
            write()
            write(*stats.keys())
        write(*stats.values())
    op.audit(r.user, f"Exported report {start} to {end}")
    return file(
        out.getvalue().encode("utf-8-sig"), f"QueueWise-{start}-{end}.csv", "text/csv"
    )


def shift(c, state):
    possible = {
        "open": ["break", "offline"],
        "break": ["open", "offline"],
        "offline": ["open"],
    }
    op.check(state in possible[c.state], "Invalid counter state.")
    op.check(
        state == "open"
        or not Booking.objects.filter(
            assigned=c, status="serving", appointment_date=tz.localdate()
        ).exists(),
        "Finish your active ticket first.",
    )
    if c.state == "offline":
        Shift.objects.create(counter=c)
    else:
        sh = get(Shift, counter=c, end=None)
        if sh.pause:
            sh.break_seconds += int((tz.now() - sh.pause).total_seconds())
            sh.pause = None
        if state == "offline":
            sh.end = tz.now()
        elif state == "break":
            sh.pause = tz.now()
        sh.save()
    c.state = state
    if state == "offline":
        c.auto_call = False
    c.save(update_fields=["state", "auto_call"])
    op.dispatch(c)


@api_view(["POST"])
@permission_classes([Staff])
@transaction.atomic
def staff(r, action):
    a = r.data
    u = r.user
    c = u.counter
    result = "Saved"
    if action == "shift":
        shift(c, a.get("state"))
        result = "Counter " + c.state
    elif action == "auto":
        op.check(c.state == "open", "Clock in to change automatic calling.")
        c.auto_call = a.get("enabled") is True
        c.save(update_fields=["auto_call"])
        op.dispatch(c)
        result = "Automatic calling " + ("on" if c.auto_call else "off")
    elif action == "hours":
        start = s.TimeField().run_validation(a.get("start"))
        end = s.TimeField().run_validation(a.get("end"))
        op.check(start < end, "Closing time must follow opening time.")
        Hours.objects.update_or_create(
            **scope(c),
            weekday=op.number(a.get("weekday"), 0, 6),
            defaults=dict(start=start, end=end, closed=a.get("closed") is True),
        )
        result = "Weekly hours updated"
    elif action == "holiday":
        d = op.date(a.get("day"))
        op.check(d >= tz.localdate(), "Choose a current or future date.")
        Holiday.objects.update_or_create(
            **scope(c), day=d, defaults={"reason": op.text(a.get("reason"))}
        )
        result = f"Holiday added {d}"
    elif action == "reopen":
        get(Holiday, **scope(c), pk=op.number(a.get("id"))).delete()
        result = "Holiday removed"
    elif action == "walkin":
        op.check(c.state == "open", "Clock in before issuing tickets.")
        x = get(op.available_services(), **scope(c), pk=op.number(a.get("service")))
        d = tz.localdate()
        t = a.get("slot")
        f = Ticket(
            data=dict(
                appointment_date=d.isoformat(),
                time_slot=t,
                service=x.pk,
                visitor_name=a.get("name"),
                visitor_phone=a.get("phone"),
            )
        )
        f.is_valid(raise_exception=True)
        op.check(op.reserve(x, d, t), "This slot is full.")
        b = op.place(
            u,
            x,
            d,
            t,
            f.validated_data["visitor_name"],
            f.validated_data["visitor_phone"],
            walkin=c,
        )
        return R({"message": "Walk-in " + b.token_number})
    elif action in ("scan", "next"):
        q = roster(c, tz.localdate())
        if action == "scan":
            try:
                pk, rev = (
                    signing.Signer(salt="queuewise-checkin-v1")
                    .unsign(op.text(a.get("code"), 300))
                    .split(".")
                )
            except (signing.BadSignature, ValueError):
                return R({"detail": "Invalid QueueWise code."}, 400)
            b = get(q, pk=pk, revision=rev)
            op.transition(c, b, "checked_in")
        else:
            b = min(
                q.filter(status="checked_in", approval="approved"),
                key=op.order,
                default=None,
            )
            op.check(b, "No checked-in tickets available.")
            op.transition(c, b, "serving")
        return R({"message": b.token_number + " • " + b.status.replace("_", " ")})
    else:
        b = get(op.mine(c), pk=op.number(a.get("id")))
        op.check(
            b.status in ["booked", "checked_in"], "This booking is no longer waiting."
        )
        if action in ("approve", "reject"):
            op.check(b.status == "booked", "Already checked in.")
            op.check(b.approval == "pending", "Booking already reviewed.")
            if action == "reject":
                b.reason = op.text(a.get("reason"), 240)
                b.status = "cancelled"
                b.approval = "rejected"
            else:
                op.check(b.approval == "pending", "Already approved.")
                b.approval = "approved"
            op.notify(b.user, f"Booking {b.approval} • {b.token_number} • {b.service_name} • {b.appointment_date} at {b.time_slot}. {b.reason}")
        elif action == "priority":
            b.emergency = op.text(a.get("reason"), 240)
        elif action == "standard":
            b.emergency = ""
        elif action == "transfer":
            target = get(peers(c).exclude(pk=c.pk), pk=op.number(a.get("counter")))
            b.assigned = target
            if not b.walkin:
                op.notify(b.user, f"{b.token_number} moved to {target.counter_name}.")
        else:
            return R(status=404)
        b.save()
        if action == "reject":
            from .wallet import refund
            refund(b)
            op.promote(b.service, b.appointment_date, b.time_slot)
        op.alerts(b)
        if action == "transfer":
            op.dispatch(b.assigned)
        result = f"{b.token_number} • {action} " + (
            b.emergency
            if action == "priority"
            else (
                b.reason
                if action == "reject"
                else b.assigned.counter_name if action == "transfer" else ""
            )
        )
    op.audit(u, result)
    return R({"message": result})
