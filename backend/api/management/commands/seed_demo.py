from django.core.management.base import BaseCommand
from django.db import transaction
from api.models import User, Counter, Service
from api.catalog import DEPTS, VALID_CATEGORIES


class Command(BaseCommand):
    help = "Add local demo accounts and fictional services to a new database."

    @transaction.atomic
    def handle(self, *args, **kwargs):
        if (
            User.objects.filter(username__in=["Meera", "Arjun"]).exists()
            or Service.objects.exists()
        ):
            self.stdout.write(
                "Skipped demo setup to preserve existing users and services."
            )
            return
        for name in ["Meera", "Arjun"]:
            u = User.objects.create_user(
                name, name.lower() + "@example.test", "secret123"
            )
        Counter.objects.create(
            user=u, department=DEPTS[0]["name"], counter_name="Counter 1"
        )
        for i, name in enumerate(["Nila", "Ravi", "Diya", "Isha", "Aman", "Tara"]):
            if User.objects.filter(username__iexact=name).exists():
                continue
            officer = User.objects.create_user(
                name, name.lower() + "@example.test", "secret123"
            )
            Counter.objects.create(
                user=officer,
                department=DEPTS[i]["name"],
                counter_name="Counter 1B" if i == 0 else f"Counter {i+1}",
            )
        groups = [
            "Birth certificate|Death certificate|Marriage certificate|Domicile certificate|Name correction|Identity verification|Record search|Certified copy|Priority certificate",
            "Driving licence|Vehicle registration|Address update|Fitness certificate|Learner permit|Permit renewal|Ownership transfer|Duplicate licence|Priority licence",
            "Property tax|Land record|Tax receipt|Property assessment|Deed copy|Tax correction|Mutation request|Ownership record|Priority assessment",
            "Clinic appointment|Health certificate|Vaccination record|Sanitation inspection|Health card|Clinic registration|Record update|Health permit|Priority clinic",
            "Trade licence|Shop registration|Vendor permit|Business renewal|Commercial permit|Trade certificate|Business name update|Shop inspection|Priority permit",
            "Welfare registration|Benefit enquiry|Income certificate|Scholarship enquiry|Document review|Family certificate|Disability card|Benefit update|Priority welfare",
        ]
        for i, group in enumerate(groups):
            for j, name in enumerate(group.split("|")):
                Service.objects.create(
                    name=name,
                    description="Demo appointment for " + name.lower() + ".",
                    department=DEPTS[i]["name"],
                    category=VALID_CATEGORIES[[0, 1, 2, 3, 1, 0][i]],
                    fee=10 * j,
                    is_priority=j == 8,
                    counter_name=f"Counter {i+1}",
                )
        self.stdout.write("Created 54 demo services, Meera and Arjun.")
