import tempfile
from datetime import timedelta
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from django.utils import timezone as tz
from rest_framework.test import APITestCase, APITransactionTestCase
from .models import (
    User,
    Service,
    Counter,
    Booking,
    Wait,
    Branch,
    Document,
    Activity,
    Notice,
    Settings,
)
from .catalog import TIME_SLOTS


class Features(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")
        cls.m = User.objects.get(username="Meera")
        cls.a = User.objects.get(username="Arjun")
        cls.other = User.objects.create_user("Other")
        cls.admin = User.objects.create_superuser(
            "super", "root@demo.test", "testpass1"
        )
        cls.day = tz.localdate().isoformat()
        cls.slot = TIME_SLOTS[0]
        cls.info = dict(
            service=1,
            appointment_date=cls.day,
            time_slot=cls.slot,
            visitor_name="Test User",
            visitor_phone="9999999999",
        )

    def post(self, u, path, data=None, expected=200):
        self.client.force_authenticate(u)
        r = self.client.post("/api/" + path + "/", data or {}, format="json")
        self.assertEqual(r.status_code, expected, (path, r.content[:500]))
        return r.json()

    def read(self, u, path, status=200):
        self.client.force_authenticate(u)
        r = self.client.get("/api/" + path + "/")
        self.assertEqual(r.status_code, status, (path, r.content[:500]))
        return r

    def book(self):
        return self.post(self.m, "bookings", self.info, 201)["id"]

    def test_qr_pdf_schedule_and_review(self):
        pk = self.book()
        qr = lambda: self.read(self.m, f"ticket/{pk}/qr").json()["code"]
        old = qr()
        self.assertTrue(
            self.read(self.m, f"ticket/{pk}/pdf").content.startswith(b"%PDF")
        )
        self.read(self.other, f"ticket/{pk}/pdf", 404)
        self.post(self.a, "operations/shift", {"state": "open"})
        self.post(self.a, "operations/scan", {"code": old}, 400)
        self.post(self.m, "desk/move", dict(id=pk, day=self.day, slot=TIME_SLOTS[1]))
        self.post(self.a, "operations/approve", dict(id=pk))
        self.post(self.a, "operations/scan", {"code": old}, 404)
        self.post(self.a, "operations/scan", {"code": qr()})
        self.post(self.a, "operations/scan", {"code": qr()}, 400)
        self.assertTrue(
            Notice.objects.filter(user=self.m, unique_key__startswith="near-").exists()
        )
        self.post(self.a, "operations/next")
        self.post(self.a, "operations/shift", {"state": "break"}, 400)
        self.post(self.a, f"counter/queue/{pk}/status", dict(status="served"))
        review = dict(id=pk, stars=5, comment="Excellent")
        self.post(self.m, "desk/review", review)
        self.post(self.m, "desk/review", review, 400)
        self.assertEqual(self.read(self.m, "desk").json()["bookings"][0]["stars"], 5)
        self.assertEqual(
            self.read(self.a, "operations").json()["performance"][0]["served"], 1
        )
        self.post(self.a, "operations/shift", {"state": "break"})
        self.post(self.a, "operations/shift", {"state": "open"})
        self.post(self.a, "operations/shift", {"state": "offline"})
        for period in ["day", "week", "month"]:
            self.assertIn(
                b"QW-",
                self.client.get("/api/operations/report/?span=" + period).content,
            )

    def test_auto_dispatch(self):
        self.post(self.a, "operations/shift", {"state": "open"})
        self.post(self.a, "operations/auto", {"enabled": True})
        for name in ["One", "Two"]:
            self.post(
                self.a,
                "operations/walkin",
                dict(service=1, slot=self.slot, name=name, phone="9999999999"),
            )
        b = Booking.objects.get(status="serving")
        self.assertEqual(b.visitor_name, "One")
        self.post(self.a, f"counter/queue/{b.id}/status", {"status": "served"})
        self.assertEqual(Booking.objects.get(status="serving").visitor_name, "Two")

    def test_waitlist_hold_and_claim(self):
        Service.objects.filter(pk=1).update(capacity_per_slot=1)
        pk = self.book()
        self.post(
            self.other, "desk/wait", dict(service=1, day=self.day, slot=self.slot)
        )
        self.post(self.a, "operations/reject", dict(id=pk, reason="Bring a valid form"))
        w = Wait.objects.get()
        self.assertEqual(w.status, "offered")
        self.post(self.m, "bookings", self.info, 409)
        self.post(
            self.other, "desk/claim", dict(id=w.pk, name="Someone", phone="9999999999")
        )
        self.assertEqual(Booking.objects.filter(user=self.other).count(), 1)
        self.post(
            self.other,
            "desk/claim",
            dict(id=w.pk, name="Someone", phone="9999999999"),
            404,
        )

    def test_expiry_promotes_next(self):
        Service.objects.filter(pk=1).update(capacity_per_slot=1)
        pk = self.book()
        for person in [self.other, self.admin]:
            self.post(
                person, "desk/wait", dict(service=1, day=self.day, slot=self.slot)
            )
        self.post(self.m, f"bookings/{pk}/cancel")
        Wait.objects.filter(status="offered").update(
            expires=tz.now() - timedelta(seconds=1)
        )
        self.read(self.admin, "inbox")
        self.assertEqual(Wait.objects.get(user=self.admin).status, "offered")

    def test_documents_and_favourites(self):
        pk = self.book()
        self.post(self.m, "desk/favourite", dict(service=1))
        self.assertEqual(self.read(self.m, "desk").json()["favourites"], [1])
        for content, status in [(b"fake", 400), (b"%PDF-1.5 test", 200)]:
            r = self.client.post(
                "/api/desk/upload/",
                dict(id=pk, file=SimpleUploadedFile("test.pdf", content)),
                format="multipart",
            )
            self.assertEqual(r.status_code, status, r.content)
        doc = Document.objects.get()
        self.read(self.other, f"document/{doc.pk}", 404)
        self.assertEqual(
            self.read(self.a, f"document/{doc.pk}").content, b"%PDF-1.5 test"
        )
        self.post(self.m, "desk/remove", dict(id=pk, document=doc.pk))

    def test_role_directory_complaint(self):
        self.post(
            None,
            "auth/register",
            dict(
                username="Newbie",
                email="new@example.test",
                password="testing123",
                role="staff",
                department="Civil Registration",
            ),
            201,
        )
        newbie = User.objects.get(username="Newbie")
        self.read(newbie, "operations", 403)
        self.read(self.a, "super", 403)
        self.post(self.m, "super/backup", {}, 403)
        self.post(self.admin, "super/branch", dict(name="West", info="West Street"))
        self.post(
            self.admin, "super/department", dict(name="Records", info="All records")
        )
        self.post(
            self.admin,
            "super/approve",
            dict(
                id=newbie.request.pk,
                branch=Branch.objects.get(name="West").pk,
                name="Desk 3",
            ),
        )
        newbie.refresh_from_db()
        self.assertEqual(self.read(newbie, "operations").json()["branch"], "West")
        pk = self.book()
        self.post(newbie, "operations/approve", dict(id=pk), 404)
        self.post(self.m, "desk/complaint", dict(message="Please help"))
        x = self.read(self.admin, "super").json()["complaints"][0]
        self.post(
            self.admin, "super/reply", dict(id=x["id"], reply="Done", resolved=True)
        )
        self.assertEqual(
            self.read(self.m, "desk").json()["complaints"][0]["status"], "resolved"
        )
        self.post(
            self.admin,
            "super/policy",
            dict(approval=False, offer_minutes=15, notify_ahead=3),
        )
        self.assertEqual(Booking.objects.get(pk=self.book()).approval, "approved")
        self.post(self.admin, "super/account", {"id": self.other.pk})
        self.assertFalse(User.objects.get(pk=self.other.pk).is_active)

    def test_walkin_priority_transfer_and_calendar(self):
        c = Counter.objects.create(
            user=self.other, counter_name="Desk 2", department=self.a.counter.department
        )
        for u in [self.a, self.other]:
            self.post(u, "operations/shift", dict(state="open"))
        for name in ["Alice", "Bella"]:
            self.post(
                self.a,
                "operations/walkin",
                dict(service=1, slot=self.slot, name=name, phone="9999999999"),
            )
        one, two = Booking.objects.order_by("pk")
        self.post(self.a, "operations/priority", dict(id=two.pk, reason=""), 400)
        self.post(
            self.a, "operations/priority", dict(id=two.pk, reason="Urgent deadline")
        )
        self.post(self.a, "operations/next")
        self.assertEqual(Booking.objects.get(status="serving").pk, two.pk)
        self.post(self.a, "operations/transfer", dict(id=one.pk, counter=c.pk))
        self.post(self.other, "operations/next")
        self.assertEqual(Booking.objects.filter(status="serving").count(), 2)
        future = tz.localdate() + timedelta(days=2)
        self.post(
            self.a, "operations/holiday", dict(day=future.isoformat(), reason="Closure")
        )
        self.post(
            self.m,
            "bookings",
            dict(self.info, appointment_date=future.isoformat()),
            400,
        )
        self.post(
            self.a,
            "operations/hours",
            dict(weekday=tz.localdate().weekday(), start="10:00", end="16:00"),
        )
        self.post(self.m, "bookings", self.info, 400)
        self.assertTrue(
            Activity.objects.filter(action__contains="Urgent deadline").exists()
        )


    def test_future_booking_staff_notifications_and_approval(self):
        future = (tz.localdate() + timedelta(days=2)).isoformat()
        pk = self.post(self.m, "bookings", dict(self.info, appointment_date=future), 201)["id"]
        token = Booking.objects.get(pk=pk).token_number
        def inbox(user):
            return self.read(user, "inbox").json()["items"]
        self.assertTrue(any(token in n["message"] and "New booking" in n["message"] for n in inbox(self.a)))
        ravi = User.objects.get(username="Ravi")
        self.assertFalse(any(token in n["message"] for n in inbox(ravi)))
        self.assertIn(pk, [b["id"] for b in self.read(self.a, "operations").json()["pending_requests"]])
        self.post(ravi, "operations/approve", {"id": pk}, 404)
        self.post(self.a, "operations/approve", {"id": pk})
        self.assertEqual(Booking.objects.get(pk=pk).approval, "approved")
        self.assertTrue(any(token in n["message"] and "Booking approved" in n["message"] for n in inbox(self.m)))
        self.assertNotIn(pk, [b["id"] for b in self.read(self.a, "operations").json()["pending_requests"]])
        self.post(self.a, "operations/approve", {"id": pk}, 400)


class Backup(APITransactionTestCase):
    def test_backup_restore(self):
        with tempfile.TemporaryDirectory() as folder, override_settings(
            BACKUP_ROOT=folder
        ):
            user = User.objects.create_superuser(
                "root", "admin@example.test", "secretpass"
            )
            self.client.force_authenticate(user)
            Settings.objects.get_or_create(pk=1)
            self.assertEqual(self.client.post("/api/super/backup/").status_code, 200)
            from .snapshots import catalog

            name = catalog()[0]["name"]
            User.objects.create_user("postbackup")
            args = dict(name=name, confirm="RESTORE", password="wrong")
            self.assertEqual(
                self.client.post("/api/super/restore/", args).status_code, 400
            )
            args["password"] = "secretpass"
            self.assertEqual(
                self.client.post("/api/super/restore/", args).status_code, 200
            )
            self.assertFalse(User.objects.filter(username="postbackup").exists())
            self.assertTrue(User.objects.filter(username="root").exists())
            self.assertEqual(len(catalog()), 2)
