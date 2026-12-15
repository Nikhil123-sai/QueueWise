from django.db import models as m
from django.contrib.auth.models import User
from django.core.validators import MinValueValidator as Min, MaxValueValidator as Max
from .catalog import *


class Counter(m.Model):
    auto_call = m.BooleanField(default=False)
    branch = m.ForeignKey("Branch", default=1, on_delete=m.PROTECT)
    state = m.CharField(max_length=12, default="offline")

    def __str__(self):
        return f"{self.branch} / {self.counter_name} ({self.user})"

    user = m.OneToOneField(User, on_delete=m.CASCADE)
    department = m.CharField(max_length=100)
    counter_name = m.CharField(max_length=120)


class Service(m.Model):
    branch = m.ForeignKey("Branch", default=1, on_delete=m.PROTECT)
    fans = m.ManyToManyField(User, blank=True)

    name = m.CharField(max_length=150)
    description = m.TextField()
    department = m.CharField(max_length=100)
    category = m.CharField(max_length=50, choices=[(x, x) for x in VALID_CATEGORIES])
    fee = m.DecimalField(
        max_digits=10, decimal_places=2, default=0, validators=[Min(0)]
    )
    rating = m.DecimalField(
        max_digits=2, decimal_places=1, default=4.8, validators=[Min(1), Max(5)]
    )
    duration_minutes = m.PositiveIntegerField(default=15, validators=[Min(5)])
    capacity_per_slot = m.PositiveIntegerField(default=4, validators=[Min(1)])
    service_mode = m.CharField(
        max_length=15,
        choices=[(x, x) for x in VALID_SERVICE_MODES],
        default="In-Person",
    )
    is_priority = m.BooleanField(default=False)
    image_url = m.CharField(max_length=1024, blank=True)
    counter_name = m.CharField(max_length=120)
    is_active = m.BooleanField(default=True)

    def __str__(self):
        return self.name


class Booking(m.Model):
    assigned = m.ForeignKey(Counter, on_delete=m.SET_NULL, null=True, blank=True)
    approval = m.CharField(max_length=16, default="approved")
    reason = m.CharField(max_length=240, blank=True)
    emergency = m.CharField(max_length=240, blank=True)
    walkin = m.BooleanField(default=False)
    served_by = m.ForeignKey(
        Counter, on_delete=m.SET_NULL, null=True, related_name="completed"
    )
    finished = m.DateTimeField(null=True)
    revision = m.PositiveIntegerField(default=0)

    user = m.ForeignKey(User, on_delete=m.PROTECT)
    service = m.ForeignKey(Service, on_delete=m.PROTECT)
    service_name = m.CharField(max_length=150)
    department_name = m.CharField(max_length=100)
    appointment_date = m.DateField()
    time_slot = m.CharField(max_length=10, choices=[(x, x) for x in TIME_SLOTS])
    fee_charged = m.DecimalField(max_digits=10, decimal_places=2)
    status = m.CharField(max_length=20, default="booked")
    visitor_name = m.CharField(max_length=120)
    visitor_phone = m.CharField(max_length=24)
    notes = m.TextField(blank=True)
    created_at = m.DateTimeField(auto_now_add=True)

    @property
    def token_number(self):
        return f"QW-{1000+self.pk}"

    @property
    def can_cancel(self):
        return self.status in ["booked", "checked_in"]

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["assigned", "appointment_date"],
                condition=m.Q(status="serving"),
                name="one_serving_per_counter",
            )
        ]


class Contact(m.Model):
    user = m.OneToOneField(User, on_delete=m.CASCADE)
    phone = m.CharField(max_length=24, blank=True)


class Branch(m.Model):
    name = m.CharField(max_length=90, unique=True)
    address = m.CharField(max_length=240, blank=True)
    enabled = m.BooleanField(default=True)

    def __str__(self):
        return self.name


class Department(m.Model):
    name = m.CharField(max_length=100, unique=True)
    description = m.CharField(max_length=250, blank=True)
    enabled = m.BooleanField(default=True)

    def __str__(self):
        return self.name


class Settings(m.Model):
    epoch = m.CharField(max_length=32, blank=True, default="")
    approval = m.BooleanField(default=True)
    notify_ahead = m.PositiveSmallIntegerField(default=2)
    offer_minutes = m.PositiveIntegerField(default=30)


class Request(m.Model):
    user = m.OneToOneField(User, on_delete=m.CASCADE)
    department = m.CharField(max_length=100)
    counter_name = m.CharField(max_length=120)
    status = m.CharField(max_length=16, default="pending")


class Holiday(m.Model):
    branch = m.ForeignKey(Branch, on_delete=m.CASCADE)
    department = m.CharField(max_length=100)
    day = m.DateField()
    reason = m.CharField(max_length=150)

    class Meta:
        unique_together = ("branch", "department", "day")


class Hours(m.Model):
    branch = m.ForeignKey(Branch, on_delete=m.CASCADE)
    department = m.CharField(max_length=100)
    weekday = m.PositiveSmallIntegerField()
    start = m.TimeField()
    end = m.TimeField()
    closed = m.BooleanField(default=False)

    class Meta:
        unique_together = ("branch", "department", "weekday")


class Shift(m.Model):
    counter = m.ForeignKey(Counter, on_delete=m.CASCADE)
    start = m.DateTimeField(auto_now_add=True)
    end = m.DateTimeField(null=True)
    pause = m.DateTimeField(null=True)
    break_seconds = m.PositiveIntegerField(default=0)


class Notice(m.Model):
    user = m.ForeignKey(User, on_delete=m.CASCADE)
    message = m.CharField(max_length=400)
    created = m.DateTimeField(auto_now_add=True)
    read = m.BooleanField(default=False)
    unique_key = m.CharField(max_length=160, null=True, unique=True)


class Wait(m.Model):
    user = m.ForeignKey(User, on_delete=m.CASCADE)
    service = m.ForeignKey(Service, on_delete=m.CASCADE)
    day = m.DateField()
    slot = m.CharField(max_length=16)
    status = m.CharField(max_length=16, default="waiting")
    expires = m.DateTimeField(null=True)
    created = m.DateTimeField(auto_now_add=True)


class Review(m.Model):
    booking = m.OneToOneField(Booking, on_delete=m.CASCADE)
    stars = m.PositiveSmallIntegerField()
    comment = m.CharField(max_length=600)


class Document(m.Model):
    booking = m.ForeignKey(Booking, on_delete=m.CASCADE)
    name = m.CharField(max_length=140)
    content = m.BinaryField()
    created = m.DateTimeField(auto_now_add=True)


class Complaint(m.Model):
    user = m.ForeignKey(User, on_delete=m.CASCADE)
    message = m.CharField(max_length=1000)
    created = m.DateTimeField(auto_now_add=True)
    status = m.CharField(max_length=30, default="open")
    reply = m.CharField(max_length=600, blank=True)


class Activity(m.Model):
    created = m.DateTimeField(auto_now_add=True)
    actor = m.CharField(max_length=150)
    action = m.CharField(max_length=500)


class Wallet(m.Model):
    user = m.OneToOneField(User, on_delete=m.PROTECT)
    balance = m.DecimalField(
        max_digits=12, decimal_places=2, default=0
    )

    class Meta:
        constraints = [
            m.CheckConstraint(
                condition=m.Q(balance__gte=0),
                name="wallet_nonnegative"
            )
        ]


class WalletEntry(m.Model):
    wallet = m.ForeignKey(Wallet, on_delete=m.PROTECT)
    booking = m.ForeignKey(
        Booking, null=True, blank=True,
        on_delete=m.PROTECT
    )
    kind = m.CharField(max_length=12)
    amount = m.DecimalField(
        max_digits=12, decimal_places=2
    )
    created = m.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["booking", "kind"],
                name="wallet_booking_kind_unique"
            )
        ]


class AppointmentBlock(m.Model):
    service = m.ForeignKey(Service, on_delete=m.CASCADE)
    day = m.DateField()
    time_slot = m.CharField(max_length=10, choices=[(x, x) for x in TIME_SLOTS])
    reason = m.CharField(max_length=150, blank=True)
    class Meta:
        unique_together = ("service", "day", "time_slot")
    def __str__(self):
        return f"{self.service} / {self.day} / {self.time_slot}"
