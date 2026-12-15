from datetime import timedelta
from django.core.management.base import BaseCommand
from django.core.mail import send_mail
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from api.models import Booking, Notice
from api.operations import slot_start

class Command(BaseCommand):
    help = 'Send due appointment reminders; schedule this command every minute.'
    def handle(self,*args,**kwargs):
        now=timezone.now()
        for b in Booking.objects.filter(appointment_date__range=(timezone.localdate(),timezone.localdate()+timedelta(days=1)),status='booked',approval='approved',walkin=False).select_related('user'):
            if not b.user.email or not now < slot_start(b.appointment_date,b.time_slot) <= now+timedelta(hours=1): continue
            with transaction.atomic():
                key=f'email-reminder-{b.pk}-{b.revision}'
                _,created=Notice.objects.get_or_create(unique_key=key,defaults={'user':b.user,'message':f'Appointment reminder: {b.service_name} at {b.time_slot}'})
                if created: send_mail('QueueWise appointment reminder',f'{b.service_name}: {b.appointment_date} at {b.time_slot}',settings.DEFAULT_FROM_EMAIL,[b.user.email],fail_silently=False)
