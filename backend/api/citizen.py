import base64, io
import qrcode
from django.core import signing
from django.http import HttpResponse
from django.db import transaction
from django.db.models import Avg, Q
from django.shortcuts import get_object_or_404 as get
from django.utils import timezone as tz
from rest_framework.decorators import api_view
from rest_framework.response import Response as R
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

from .models import (
    Booking,
    Service,
    Notice,
    Review,
    Wait,
    Document,
    Complaint,
    Branch,
    Counter,
)

from . import operations as op
from .views import Ticket, Staff


def code(b):
    return signing.Signer(
        salt="queuewise-checkin-v1"
    ).sign(
        f"{b.pk}.{b.revision}"
    )


def qr(b):
    out = io.BytesIO()

    qrcode.make(
        code(b)
    ).save(
        out,
        format="PNG"
    )

    return out.getvalue()


def file(
    content,
    name,
    mime="application/octet-stream"
):
    response = HttpResponse(
        content,
        content_type=mime
    )

    response["Content-Disposition"] = (
        f'attachment; filename="{name}"'
    )

    response["Cache-Control"] = (
        "private, no-store"
    )

    response["X-Content-Type-Options"] = (
        "nosniff"
    )

    return response


def pdf(b):

    out = io.BytesIO()

    p = canvas.Canvas(
        out,
        pagesize=(420, 585)
    )

    p.setTitle(
        "QueueWise " + b.token_number
    )

    p.setFillColorRGB(
        0.13,
        0.15,
        0.35
    )

    p.rect(
        0,
        470,
        420,
        115,
        fill=1,
        stroke=0
    )

    p.setFillColorRGB(
        1,
        1,
        1
    )

    p.setFont(
        "Helvetica-Bold",
        15
    )

    p.drawString(
        26,
        549,
        "QueueWise    /    Appointment"
    )

    p.setFont(
        "Helvetica-Bold",
        29
    )

    p.drawString(
        26,
        499,
        b.token_number
    )

    p.setFillColorRGB(
        0.13,
        0.15,
        0.35
    )

    for i, (label, value) in enumerate(
        [
            (
                "Service",
                b.service_name
            ),

            (
                "Branch",
                b.service.branch.name
            ),

            (
                "Counter",
                (
                    b.assigned.counter_name
                    if b.assigned
                    else b.service.counter_name
                ),
            ),

            (
                "Date",
                str(
                    b.appointment_date
                )
            ),

            (
                "Time",
                b.time_slot + " IST"
            ),

            (
                "Status",
                b.approval
                + " / "
                + b.status
            ),

            (
                "Fee",
                "INR "
                + str(
                    b.fee_charged
                )
            ),
        ]
    ):

        p.setFont(
            "Helvetica-Bold",
            10
        )

        p.drawString(
            26,
            440 - i * 28,
            label
        )

        p.setFont(
            "Helvetica",
            11
        )

        p.drawString(
            106,
            440 - i * 28,
            str(value)[:48]
        )

    p.drawImage(
        ImageReader(
            io.BytesIO(
                qr(b)
            )
        ),
        112,
        48,
        196,
        196
    )

    p.setFont(
        "Helvetica",
        10
    )

    p.drawCentredString(
        210,
        26,
        (
            "Show this private code at your counter. "
            "Check live status in My desk."
        )
    )

    p.save()

    return file(
        out.getvalue(),
        b.token_number + ".pdf",
        "application/pdf"
    )


@api_view(["GET"])
def ticket(
    r,
    pk,
    kind
):

    b = get(
        Booking,
        user=r.user,
        pk=pk,
        walkin=False
    )

    if kind == "pdf":

        return pdf(b)

    return R(
        dict(
            code=code(b),

            image=(
                "data:image/png;base64,"
                + base64
                .b64encode(
                    qr(b)
                )
                .decode()
            ),
        )
    )


@api_view(["GET"])
def document(
    r,
    pk
):

    doc = get(
        Document,
        pk=pk
    )

    b = doc.booking

    if b.user != r.user:

        if (
            not Staff()
            .has_permission(
                r,
                None
            )

            or not op
            .mine(
                r.user.counter
            )
            .filter(
                pk=b.pk
            )
            .exists()
        ):

            return R(
                status=404
            )

        op.audit(
            r.user,
            "Downloaded document for "
            + b.token_number
        )

    return file(
        doc.content,

        (
            "document-"
            + str(doc.pk)
            + "."
            + doc.name
            .split(".")[-1]
            .lower()
        )
    )


def docs(b):

    return list(
        b.document_set.values(
            "id",
            "name"
        )
    )


@api_view(["GET"])
@transaction.atomic
def inbox(r):

    if Wait.objects.filter(
        status="offered",
        expires__lte=tz.now()
    ).exists():

        op.refresh_wait()

    q = Notice.objects.filter(
        user=r.user
    ).order_by(
        "-pk"
    )

    return R(
        dict(

            unread=q.filter(
                read=False
            ).count(),

            items=list(
                q.values()[:60]
            )

        )
    )


@api_view(["GET"])
@transaction.atomic
def desk(r):

    op.refresh_wait()

    u = r.user

    bookings = []

    for b in (
        Booking.objects
        .filter(
            user=u,
            walkin=False
        )
        .select_related(
            "service__branch",
            "assigned",
            "review"
        )
        .order_by(
            "-appointment_date",
            "-pk"
        )
    ):

        review = getattr(
            b,
            "review",
            None
        )

        bookings.append(
            dict(

                Ticket(b).data,

                branch=(
                    b.service
                    .branch
                    .name
                ),

                counter=(
                    b.assigned.counter_name
                    if b.assigned
                    else b.service.counter_name
                ),

                documents=docs(b),

                stars=(
                    review.stars
                    if review
                    else 0
                ),

                comment=(
                    review.comment
                    if review
                    else ""
                ),

            )
        )

    return R(
        dict(

            bookings=bookings,

            favourites=list(
                u.service_set
                .values_list(
                    "id",
                    flat=True
                )
            ),

            services=list(
                op.available_services()
                .order_by(
                    "name"
                )
                .values(
                    "id",
                    "name",
                    "branch__name",
                    "department",
                    "rating",
                    "fee"
                )
            ),

            wait=list(
                Wait.objects
                .filter(
                    user=u,
                    status__in=[
                        "waiting",
                        "offered"
                    ]
                )
                .values(
                    "id",
                    "service__name",
                    "day",
                    "slot",
                    "status",
                    "expires"
                )
            ),

            complaints=list(
                Complaint.objects
                .filter(
                    user=u
                )
                .order_by(
                    "-pk"
                )
                .values()
            ),

        )
    )


@api_view(["POST"])
@transaction.atomic
def citizen(
    r,
    action
):

    a = r.data

    u = r.user

    # -----------------------------------------------------
    # MARK NOTIFICATIONS AS READ
    # -----------------------------------------------------

    if action == "read":

        Notice.objects.filter(
            user=u
        ).update(
            read=True
        )

    # -----------------------------------------------------
    # COMPLAINT
    # -----------------------------------------------------

    elif action == "complaint":

        Complaint.objects.create(

            user=u,

            message=op.text(
                a.get("message"),
                1000
            )

        )

    # -----------------------------------------------------
    # FAVOURITES / WAITLIST
    # -----------------------------------------------------

    elif action in (
        "favourite",
        "wait"
    ):

        x = get(
            op.available_services(),

            pk=op.number(
                a.get("service")
            )
        )

        if action == "favourite":

            if x.fans.filter(
                pk=u.pk
            ).exists():

                x.fans.remove(u)

            else:

                x.fans.add(u)

        else:

            d = op.date(
                a.get("day")
            )

            t = a.get(
                "slot"
            )

            op.check(

                not op.reserve(
                    x,
                    d,
                    t
                ),

                (
                    "This slot is available. "
                    "Book it directly."
                )

            )

            criteria = dict(

                user=u,

                service=x,

                day=d,

                slot=t

            )

            op.check(

                not Wait.objects.filter(

                    **criteria,

                    status__in=[
                        "waiting",
                        "offered"
                    ]

                ).exists(),

                (
                    "You already joined "
                    "this list."
                ),

            )

            Wait.objects.create(
                **criteria
            )

    # -----------------------------------------------------
    # WAITLIST LEAVE / CLAIM
    # -----------------------------------------------------

    elif action in (
        "leave",
        "claim"
    ):

        w = get(

            Wait,

            user=u,

            pk=op.number(
                a.get("id")
            ),

            status__in=[
                "waiting",
                "offered"
            ]

        )

        if action == "claim":

            op.check(

                (
                    w.status == "offered"
                    and
                    w.expires > tz.now()
                ),

                (
                    "Offer expired. "
                    "Refresh your desk."
                ),

            )

            op.check(

                (
                    w.slot
                    in op.schedule(
                        w.service,
                        w.day
                    )

                    and

                    op.taken(
                        w.service,
                        w.day
                    )[w.slot]

                    <

                    w.service
                    .capacity_per_slot
                ),

                (
                    "This slot is "
                    "no longer open."
                ),

            )

            f = Ticket(

                data=dict(

                    service=w.service_id,

                    appointment_date=(
                        w.day.isoformat()
                    ),

                    time_slot=w.slot,

                    visitor_name=(
                        a.get("name")
                    ),

                    visitor_phone=(
                        a.get("phone")
                    ),

                )
            )

            f.is_valid(
                raise_exception=True
            )

            op.place(

                u,

                w.service,

                w.day,

                w.slot,

                f.validated_data[
                    "visitor_name"
                ],

                f.validated_data[
                    "visitor_phone"
                ],

            )

            w.status = "claimed"

        else:

            w.status = "left"

        w.save()

        op.promote(
            w.service,
            w.day,
            w.slot
        )

    # -----------------------------------------------------
    # ACTIONS ON EXISTING BOOKING
    # -----------------------------------------------------

    else:

        b = get(

            Booking,

            pk=op.number(
                a.get("id")
            ),

            user=u,

            walkin=False

        )

        # =================================================
        # RESCHEDULE BOOKING
        # =================================================

        if action == "move":

            op.check(

                b.status == "booked",

                (
                    "Only unprocessed "
                    "bookings can move."
                )

            )

            d = op.date(
                a.get("day")
            )

            t = a.get(
                "slot"
            )

            old = (
                b.appointment_date,
                b.time_slot
            )

            # Make sure the new slot is different
            # and is still available.

            op.check(

                (
                    (d, t) != old

                    and

                    op.reserve(
                        b.service,
                        d,
                        t
                    )
                ),

                (
                    "Choose another "
                    "open slot."
                ),

            )

            # ---------------------------------------------
            # UPDATE BOOKING
            # ---------------------------------------------

            b.appointment_date = d

            b.time_slot = t

            # Remove previous staff assignment.
            # The rescheduled appointment should return
            # to the shared staff queue.

            b.assigned = None

            # Clear old emergency priority.

            b.emergency = ""

            # Clear old rejection / approval reason.

            b.reason = ""

            # Make old QR invalid.

            b.revision += 1

            # When approval is enabled, staff must
            # approve the rescheduled appointment again.

            b.approval = (
                "pending"
                if op.config().approval
                else "approved"
            )

            b.save()

            # ---------------------------------------------
            # RELEASE OLD SLOT
            # ---------------------------------------------

            op.promote(
                b.service,
                *old
            )

            # ---------------------------------------------
            # NOTIFY CITIZEN
            # ---------------------------------------------

            op.notify(

                u,

                (
                    f"{b.token_number} "
                    f"moved to {d} at {t}. "
                    "Use the updated QR code."
                ),

                (
                    f"reschedule-"
                    f"{b.pk}-"
                    f"{b.revision}-"
                    "citizen"
                )

            )

            # ---------------------------------------------
            # NOTIFY STAFF
            # ---------------------------------------------

            # Find every active staff counter responsible
            # for this service's branch and department.

            staff_counters = (

                Counter.objects.filter(

                    branch=b.service.branch,

                    department=(
                        b.department_name
                    ),

                    user__is_active=True,

                )

                .select_related(
                    "user"
                )

            )

            for counter in staff_counters:

                op.notify(

                    counter.user,

                    (
                        "Rescheduled appointment • "
                        f"{b.token_number} • "
                        f"{b.service_name} • "
                        f"{d} at {t} • "
                        f"{b.approval}."
                    ),

                    (
                        f"reschedule-"
                        f"{b.pk}-"
                        f"{b.revision}-"
                        f"staff-"
                        f"{counter.pk}"
                    )

                )

            # ---------------------------------------------
            # AUDIT LOG
            # ---------------------------------------------

            op.audit(

                u,

                (
                    f"{b.token_number} "
                    "rescheduled from "
                    f"{old[0]} "
                    f"{old[1]} "
                    f"to {d} {t}"
                )

            )

        # =================================================
        # REVIEW
        # =================================================

        elif action == "review":

            op.check(

                (
                    b.status == "served"

                    and

                    not hasattr(
                        b,
                        "review"
                    )
                ),

                (
                    "One review per "
                    "completed booking."
                ),

            )

            Review.objects.create(

                booking=b,

                stars=op.number(
                    a.get("stars"),
                    1,
                    5
                ),

                comment=op.text(
                    a.get("comment"),
                    600
                ),

            )

            b.service.rating = round(

                Review.objects.filter(

                    booking__service=(
                        b.service
                    )

                ).aggregate(

                    avg=Avg(
                        "stars"
                    )

                )["avg"],

                1,

            )

            b.service.save(
                update_fields=[
                    "rating"
                ]
            )

        # =================================================
        # DOCUMENT UPLOAD
        # =================================================

        elif action == "upload":

            op.check(

                (
                    b.status == "booked"

                    and

                    b.appointment_date
                    >=
                    tz.localdate()
                ),

                (
                    "Upload before "
                    "check-in."
                ),

            )

            f = r.FILES.get(
                "file"
            )

            op.check(

                (
                    f

                    and

                    0
                    <
                    f.size
                    <=
                    3 * 1024 * 1024

                    and

                    b.document_set.count()
                    <
                    5
                ),

                (
                    "Up to five documents "
                    "of 3 MB each."
                ),

            )

            data = f.read()

            ext = (
                f.name
                .rsplit(
                    ".",
                    1
                )[-1]
                .lower()
            )

            sig = {

                "pdf":
                    b"%PDF-",

                "png":
                    b"\x89PNG\r\n\x1a\n",

                "jpg":
                    b"\xff\xd8\xff",

                "jpeg":
                    b"\xff\xd8\xff",

            }

            op.check(

                (
                    ext in sig

                    and

                    data.startswith(
                        sig[ext]
                    )
                ),

                (
                    "Use PDF, PNG "
                    "or JPEG."
                )

            )

            Document.objects.create(

                booking=b,

                name=(

                    f.name[:126]
                    + "."
                    + ext

                    if len(f.name) > 140

                    else f.name

                ),

                content=data,

            )

        # =================================================
        # REMOVE DOCUMENT
        # =================================================

        elif action == "remove":

            op.check(

                b.status == "booked",

                (
                    "Documents are locked "
                    "after check-in."
                )

            )

            get(

                Document,

                pk=op.number(
                    a.get(
                        "document"
                    )
                ),

                booking=b

            ).delete()

        else:

            return R(
                status=404
            )

    return R(
        {
            "ok": True
        }
    )