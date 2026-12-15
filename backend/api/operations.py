"""Shared capacity, scheduling and counter rules for all booking entry points."""

from collections import Counter as Counts
from django.db import transaction
from datetime import datetime, timedelta
from django.utils import timezone as tz
from django.db.models import Q
from rest_framework.exceptions import ValidationError
from rest_framework import serializers as s
from .models import (
    Booking,
    Counter,
    Service,
    Settings,
    Department,
    Activity,
    Notice,
    Wait,
    Hours,
    Holiday,
    AppointmentBlock,
)
from .catalog import TIME_SLOTS


def check(condition, message):
    if not condition:
        raise ValidationError({"detail": message})


def number(v, minimum=1, maximum=2147483647):
    return s.IntegerField(min_value=minimum, max_value=maximum).run_validation(v)


def text(v, n=150):
    return s.CharField(max_length=n).run_validation(v)


def date(v):
    return s.DateField().run_validation(v)


def audit(u, msg):
    Activity.objects.create(actor=u.username, action=msg)


def config():
    return Settings.objects.get_or_create(pk=1)[0]


def notify(u, msg, key=None):
    if key:
        Notice.objects.get_or_create(
            unique_key=key, defaults={"user": u, "message": msg}
        )
    else:
        Notice.objects.create(user=u, message=msg)


def notify_staff(b):
    """Notify active counters in the booking's own branch and department."""
    counters = Counter.objects.filter(branch_id=b.service.branch_id,
        department=b.department_name, user__is_active=True).select_related("user")
    for c in counters:
        notify(c.user, f"New booking • {b.token_number} • {b.service_name} • {b.appointment_date} at {b.time_slot} • {b.approval}.",
               f"booking-{b.pk}-{b.revision}-{c.user_id}")


def local(c):
    return Booking.objects.filter(
        service__branch=c.branch, department_name=c.department
    )


def mine(c):
    return local(c).filter(Q(assigned=c) | Q(assigned=None))


def available_services():
    return Service.objects.filter(
        is_active=True,
        branch__enabled=True,
        department__in=Department.objects.filter(enabled=True).values("name"),
    )


def slot_start(d, t):
    return tz.make_aware(datetime.combine(d, datetime.strptime(t, "%I:%M %p").time()))

def expired(d, t):
    return slot_start(d, t) <= tz.now()

def schedule(x, d):
    if d < tz.localdate() or not available_services().filter(pk=x.id).exists():
        return []
    key = dict(branch=x.branch, department=x.department)
    if Holiday.objects.filter(**key, day=d).exists():
        return []
    h = Hours.objects.filter(**key, weekday=d.weekday()).first()
    if not h:
        return [t for t in TIME_SLOTS if not expired(d, t)]
    if h.closed:
        return []
    return [
        t
        for t in TIME_SLOTS
        if h.start <= datetime.strptime(t, "%I:%M %p").time() < h.end and not expired(d, t)
    ]


def taken(x, d):
    return Counts(
        Booking.objects.filter(service=x, appointment_date=d)
        .exclude(status__in=["cancelled", "no_show"])
        .values_list("time_slot", flat=True)
    )


def promote(x, d, slot):
    group = Wait.objects.filter(service=x, day=d, slot=slot)
    group.filter(status="offered", expires__lte=tz.now()).update(status="expired")
    if slot not in schedule(x, d):
        return
    left = (
        x.capacity_per_slot - taken(x, d)[slot] - group.filter(status="offered").count()
    )
    if left <= 0:
        return
    for w in group.filter(status="waiting", user__is_active=True).order_by("id")[:left]:
        w.status = "offered"
        w.expires = tz.now() + timedelta(minutes=config().offer_minutes)
        w.save()
        notify(
            w.user,
            f"Seat available • {x.name}, {d} at {slot}. Claim it in My desk before {tz.localtime(w.expires):%d %b %H:%M} IST.",
        )


def refresh_wait():
    for w in Wait.objects.filter(
        status="offered", expires__lte=tz.now()
    ).select_related("service"):
        promote(w.service, w.day, w.slot)
    Wait.objects.filter(
        day__lt=tz.localdate(), status__in=["waiting", "offered"]
    ).update(status="expired")


def occupied(x, d):
    counts = taken(x, d)
    counts.update(
        Wait.objects.filter(
            service=x, day=d, status="offered", expires__gt=tz.now()
        ).values_list("slot", flat=True)
    )
    return counts


def reserve(x, d, t):
    check(t in schedule(x, d), "This service is closed for that date or time.")
    promote(x, d, t)
    return occupied(x, d)[t] < x.capacity_per_slot


@transaction.atomic
def place(u, x, d, t, name, phone, notes="", walkin=None):
    if not walkin:
        check(not expired(d, t), "This time slot has expired.")
    from .wallet import debit, WalletEntry
    wallet = debit(u, x.fee) if not walkin else None
    b = Booking.objects.create(
        user=u,
        service=x,
        appointment_date=d,
        time_slot=t,
        visitor_name=name,
        visitor_phone=phone,
        notes=notes,
        service_name=x.name,
        department_name=x.department,
        fee_charged=x.fee,
        approval="pending" if not walkin and config().approval else "approved",
        assigned=walkin,
        walkin=bool(walkin),
        status="checked_in" if walkin else "booked",
    )
    if wallet is not None:
        WalletEntry.objects.create(
            wallet=wallet, booking=b,
            kind="payment", amount=-x.fee
        )
    if not walkin:
        notify(u, f"{b.token_number} • {x.name} on {d}, {t} • {b.approval}.")
        notify_staff(b)
    else:
        audit(u, "Walk-in " + b.token_number)
    alerts(b)
    if walkin:
        dispatch(walkin)
    return b


def order(b):
    return (not bool(b.emergency), TIME_SLOTS.index(b.time_slot), b.pk)


def line(b):
    rank = ["serving", "checked_in", "booked"]
    q = Booking.objects.filter(
        service__branch_id=b.service.branch_id,
        department_name=b.department_name,
        appointment_date=b.appointment_date,
        status__in=rank,
        approval="approved",
    )
    if b.assigned_id:
        q = q.filter(Q(assigned=b.assigned) | Q(assigned=None))
    return sorted(q, key=lambda a: (rank.index(a.status), order(a)))


def alerts(b):
    if b.appointment_date != tz.localdate():
        return
    n = config().notify_ahead
    for i, a in enumerate(line(b)):
        if not a.walkin and a.status == "checked_in" and i <= n:
            notify(
                a.user,
                f"{a.token_number} • Your turn is close. {i} ahead. Please stay near your counter.",
                f"near-{a.pk}-{a.revision}",
            )


def transition(c, b, target):
    check(b.approval == "approved", "Approve this booking first.")
    check(b.assigned_id in (None, c.pk), "This booking belongs to another counter.")
    allowed = {
        "booked": ["checked_in", "no_show"],
        "checked_in": ["serving", "no_show"],
        "serving": ["served", "no_show"],
    }
    check(target in allowed.get(b.status, []), "Invalid queue transition.")
    check(
        b.appointment_date == tz.localdate(),
        "Use today’s appointments for check-in and service.",
    )
    if target in ("serving", "checked_in"):
        check(c.state == "open", "Clock in or resume your counter first.")
    if target == "serving":
        check(
            not Booking.objects.filter(
                assigned=c, status="serving", appointment_date=b.appointment_date
            ).exists(),
            "Finish the current ticket first.",
        )
    if target == "served":
        b.served_by = c
        b.finished = tz.now()
    b.assigned = c
    b.status = target
    b.save()
    if target == "no_show":
        promote(b.service, b.appointment_date, b.time_slot)
    audit(c.user, b.token_number + " • " + target)
    if not b.walkin:
        notify(
            b.user, f'{b.token_number} • {target.replace("_"," ")} at {c.counter_name}.'
        )
    alerts(b)

    if target in ("checked_in", "served", "no_show"):
        dispatch(c)


def dispatch(c):
    """Assign the next checked-in visitor while the caller holds the write transaction."""
    if not c.auto_call or c.state != "open":
        return
    q = mine(c).filter(appointment_date=tz.localdate())
    if q.filter(status="serving", assigned=c).exists():
        return
    nxt = min(
        q.filter(status="checked_in", approval="approved"), key=order, default=None
    )
    if nxt:
        transition(c, nxt, "serving")
