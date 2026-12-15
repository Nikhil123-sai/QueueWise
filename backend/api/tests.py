from freezegun import freeze_time
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase
from .models import Service


@freeze_time("2026-12-14 02:30:00")
class Flow(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_demo")

    def login(self, name):
        tokens = self.client.post(
            "/api/auth/login/", dict(username=name, password="secret123"), format="json"
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + tokens["access"])
        return tokens

    def test_catalog(self):
        self.assertEqual(self.client.get("/api/services/").json()["count"], 48)
        self.assertEqual(len(self.client.get("/api/departments/").json()), 6)
        self.assertEqual(self.client.get("/api/services/9/").status_code, 404)
        self.login("Meera")
        self.assertEqual(self.client.get("/api/services/").json()["count"], 54)
        self.assertEqual(self.client.get("/api/counter/queue/").status_code, 403)

    def test_auth(self):
        self.assertEqual(
            self.client.post(
                "/api/auth/register/",
                dict(
                    username="testuser",
                    email="test@example.org",
                    password="longpassword",
                    role="staff",
                ),
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/register/",
                dict(
                    username="testuser",
                    email="test@example.org",
                    password="longpassword",
                ),
            ).status_code,
            201,
        )
        tokens = self.login("Arjun")
        self.assertTrue(self.client.get("/api/auth/profile/").json()["is_staff_member"])
        data = {"refresh": tokens["refresh"]}
        self.assertEqual(self.client.post("/api/auth/refresh/", data).status_code, 200)
        self.assertEqual(self.client.post("/api/auth/logout/", data).status_code, 204)
        self.assertEqual(self.client.post("/api/auth/refresh/", data).status_code, 401)

    def test_booking(self):
        self.login("Meera")
        Service.objects.filter(pk=1).update(capacity_per_slot=1)
        url = "/api/bookings/"
        slots = self.client.get("/api/services/1/availability/").json()
        self.assertEqual(len(slots), 8)
        data = dict(
            service=1,
            appointment_date=str(timezone.localdate()),
            time_slot=slots[0]["time_slot"],
            visitor_name="Demo",
            visitor_phone="0000000000",
        )
        self.assertEqual(self.client.post(url, data).status_code, 201)
        self.assertEqual(self.client.post(url, data).status_code, 409)
        self.assertEqual(self.client.post(url + "1/cancel/").status_code, 200)
        self.assertEqual(self.client.post(url, data).status_code, 201)
        self.assertEqual(self.client.get(url).json()["count"], 2)
        self.login("Arjun")
        self.assertEqual(len(self.client.get("/api/counter/queue/").json()), 2)
        self.assertEqual(
            self.client.post(
                "/api/counter/queue/2/status/", {"status": "checked_in"}
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post("/api/operations/approve/", {"id": 2}).status_code, 200
        )
        self.assertEqual(
            self.client.post("/api/operations/shift/", {"state": "open"}).status_code,
            200,
        )
        for st in ["checked_in", "serving", "served"]:
            self.assertEqual(
                self.client.post(
                    "/api/counter/queue/2/status/", {"status": st}
                ).status_code,
                200,
            )
        self.assertEqual(
            self.client.get("/api/counter/dashboard/").json()["kpis"]["served_count"], 1
        )
        self.login("Meera")
        self.assertEqual(self.client.get(url + "2/").json()["status"], "served")

    def test_services(self):
        self.login("Arjun")
        url = "/api/counter/services/"
        self.assertEqual(self.client.get(url + "10/").status_code, 404)
        data = dict(
            name="Example", description="Example appointment", category="Certificates"
        )
        self.assertEqual(self.client.post(url, data, format="json").status_code, 403)
        item = url + "1/"
        self.assertEqual(self.client.put(item, data, format="json").status_code, 403)
        self.assertEqual(self.client.patch(item, {"fee": "15.00"}, format="json").status_code, 403)
        self.assertEqual(self.client.delete(item).status_code, 403)

