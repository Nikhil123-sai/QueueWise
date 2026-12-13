from django.contrib import admin
from .models import Counter, Service

admin.site.register([Counter, Service])
