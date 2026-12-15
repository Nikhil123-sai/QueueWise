from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.models import User
from django.core.exceptions import ValidationError
from django import forms
from .models import Counter, Contact, Request, Service, Booking, Hours, Holiday, Branch, Department, AppointmentBlock

class SuperuserAdminSite(admin.AdminSite):
    def has_permission(self, request):
        return request.user.is_active and request.user.is_superuser and request.user.is_staff

# Keep the standard admin URL and login, but restrict it to superusers.
admin.site.has_permission = SuperuserAdminSite().has_permission
admin.site.site_header = "QueueWise Administration"
admin.site.site_title = "QueueWise Admin"
admin.site.index_title = "User and appointment management"

class ContactInline(admin.StackedInline):
    model = Contact
    extra = 0

class CounterInline(admin.StackedInline):
    model = Counter
    extra = 0

admin.site.unregister(User)
@admin.register(User)
class QueueUserAdmin(UserAdmin):
    inlines = [ContactInline, CounterInline]
    list_display = ("username", "email", "account_role", "is_active", "last_login")
    list_filter = ("is_active", "is_superuser", "is_staff")
    @admin.display(description="Role")
    def account_role(self, obj):
        return "Admin" if obj.is_superuser else "Staff" if hasattr(obj, "counter") else "Citizen"

@admin.register(Counter)
class CounterAdmin(admin.ModelAdmin):
    list_display = ("user", "counter_name", "department", "branch", "state")
    search_fields = ("user__username", "user__email", "counter_name", "department")

class ServiceAdminForm(forms.ModelForm):
    assigned_counter = forms.ModelChoiceField(queryset=Counter.objects.all())
    class Meta:
        model = Service
        exclude = ("fans", "branch", "department", "counter_name")
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            self.fields["assigned_counter"].initial = Counter.objects.filter(branch=self.instance.branch, department=self.instance.department, counter_name=self.instance.counter_name).first()
    def save(self, commit=True):
        obj = super().save(commit=False)
        c = self.cleaned_data["assigned_counter"]
        obj.branch, obj.department, obj.counter_name = c.branch, c.department, c.counter_name
        if commit:
            obj.save()
            self.save_m2m()
        return obj

@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    form = ServiceAdminForm
    list_display = ("name", "department", "counter_name", "fee", "is_active")
    list_filter = ("is_active", "department", "branch")
    search_fields = ("name", "counter_name")
    def has_delete_permission(self, request, obj=None):
        return False

@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("id", "user", "service", "appointment_date", "time_slot", "status")
    list_filter = ("status", "appointment_date")
    search_fields = ("user__username", "visitor_name", "service_name")
    def has_add_permission(self, request): return False
    def has_change_permission(self, request, obj=None): return False
    def has_delete_permission(self, request, obj=None): return False

@admin.register(AppointmentBlock)
class BlockAdmin(admin.ModelAdmin):
    list_display = ("service", "day", "time_slot", "reason")
    list_filter = ("day", "service")

admin.site.register([Contact, Request, Hours, Holiday, Branch, Department])
