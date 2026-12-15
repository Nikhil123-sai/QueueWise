import os
from datetime import timedelta
from django.conf import settings
from django.core.mail import EmailMessage
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from .models import Booking, Notice
from .operations import slot_start

@api_view(['GET'])
def calendar(request, pk):
    b = get_object_or_404(Booking, pk=pk, user=request.user, walkin=False)
    if b.status in ('cancelled','no_show') or b.approval == 'rejected':
        raise ValidationError('Appointment is no longer active.')
    from icalendar import Calendar, Event, Alarm
    c=Calendar(); c.add('prodid','-//QueueWise//Appointments//EN'); c.add('version','2.0')
    e=Event(); start=slot_start(b.appointment_date,b.time_slot)
    e.add('uid',f'queuewise-{b.pk}@queuewise'); e.add('dtstamp',timezone.now()); e.add('dtstart',start); e.add('dtend',start+timedelta(minutes=b.service.duration_minutes)); e.add('summary',b.service_name); e.add('sequence',b.revision)
    a=Alarm(); a.add('action','DISPLAY'); a.add('description','QueueWise appointment in one hour'); a.add('trigger',-timedelta(hours=1)); e.add_component(a); c.add_component(e)
    return HttpResponse(c.to_ical(),content_type='text/calendar')

@api_view(['POST'])
def support(request):
    title=str(request.data.get('title','')).strip(); detail=str(request.data.get('detail','')).strip(); f=request.FILES.get('attachment')
    if not title or len(title)>150 or not detail or len(detail)>4000:
        raise ValidationError('Enter a title and detailed explanation (maximum 4000 characters).')
    recipient=os.environ.get('SUPPORT_EMAIL','')
    if not recipient: raise ValidationError('Support email is not configured.')
    mail=EmailMessage('QueueWise support: '+title, f'User: {request.user.username}\nEmail: {request.user.email}\n\n{detail}',settings.DEFAULT_FROM_EMAIL,[recipient])
    if f:
        if f.size>5*1024*1024: raise ValidationError('Attachment exceeds 5 MB.')
        content=f.read(); ext=f.name.lower().rsplit('.',1)[-1]
        if ext=='pdf' and content.startswith(b'%PDF-'): mime='application/pdf'
        elif ext in ('jpg','jpeg') and content.startswith(b'\xff\xd8\xff'): mime='image/jpeg'
        else: raise ValidationError('Only PDF or JPEG files are accepted.')
        mail.attach(f.name,content,mime)
    mail.send(fail_silently=False)
    return Response({'detail':'Support report submitted.'})
