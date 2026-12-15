from django.urls import path
from django.contrib import admin
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from api import views as v

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/login/", TokenObtainPairView.as_view()),
    path("api/auth/refresh/", TokenRefreshView.as_view()),
    path("api/services/<int:pk>/availability/", v.services, {"availability": True}),
]
for route, view in [
    ("auth/register", v.register),
    ("auth/profile", v.profile),
    ("auth/logout", v.logout),
    ("departments", v.departments),
    ("services", v.services),
    ("services/<int:pk>", v.services),
    ("bookings", v.bookings),
    ("bookings/<int:pk>", v.detail),
    ("bookings/<int:pk>/cancel", v.cancel),
    ("counter/dashboard", v.dashboard),
    ("counter/queue", v.queue),
    ("counter/queue/<int:pk>/status", v.advance),
    ("counter/services", v.manage),
    ("counter/services/<int:pk>", v.manage),
]:
    urlpatterns.append(path("api/" + route + "/", view))

from api import citizen as ct, staff as st

urlpatterns += [
    path("api/desk/", ct.desk),
    path("api/inbox/", ct.inbox),
    path("api/desk/<str:action>/", ct.citizen),
    path("api/ticket/<int:pk>/<str:kind>/", ct.ticket),
    path("api/document/<int:pk>/", ct.document),
    path("api/operations/", st.console),
    path("api/operations/report/", st.report),
    path("api/operations/<str:action>/", st.staff),
]

from api.wallet import wallet_view
urlpatterns.append(path("api/wallet/", wallet_view))

from api import enhancements as enh
urlpatterns += [path('api/calendar/<int:pk>/', enh.calendar), path('api/support/', enh.support)]
