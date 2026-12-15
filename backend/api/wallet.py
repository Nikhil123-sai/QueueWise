import os
from decimal import Decimal
from django.db import transaction
from django.db.models import F
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError, PermissionDenied
from .models import Wallet, WalletEntry


def enabled():
    return os.environ.get("QUEUEWISE_DEMO_WALLET") == "1"


def debit(user, fee):
    if not enabled():
        return None

    if hasattr(user, "counter") or user.is_superuser:
        raise PermissionDenied("Citizen bookings only.")

    wallet, _ = Wallet.objects.get_or_create(user=user)

    updated = Wallet.objects.filter(
        pk=wallet.pk, balance__gte=fee
    ).update(balance=F("balance") - fee)

    if not updated:
        raise ValidationError({
            "detail": "Insufficient wallet balance. Add demo money first."
        })

    return wallet


@transaction.atomic
def refund(booking):
    payment = WalletEntry.objects.filter(
        booking=booking, kind="payment"
    ).first()

    if payment is None:
        return

    entry, created = WalletEntry.objects.get_or_create(
        booking=booking,
        kind="refund",
        defaults={
            "wallet": payment.wallet,
            "amount": -payment.amount
        }
    )

    if created:
        Wallet.objects.filter(
            pk=payment.wallet_id
        ).update(balance=F("balance") + entry.amount)


@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@transaction.atomic
def wallet_view(request):
    if not enabled():
        return Response({
            "detail": "Demo wallet disabled."
        }, status=403)

    if hasattr(request.user, "counter") or request.user.is_superuser:
        raise PermissionDenied("Citizen wallet only.")

    wallet, _ = Wallet.objects.get_or_create(
        user=request.user
    )

    if request.method == "POST":
        amount = serializers.DecimalField(
            max_digits=7,
            decimal_places=2,
            min_value=Decimal("1"),
            max_value=Decimal("10000")
        ).run_validation(request.data.get("amount"))

        updated = Wallet.objects.filter(
            pk=wallet.pk,
            balance__lte=Decimal("100000") - amount
        ).update(balance=F("balance") + amount)

        if not updated:
            raise ValidationError({
                "detail": "Demo wallet limit is INR 100000."
            })

        WalletEntry.objects.create(
            wallet=wallet,
            kind="deposit",
            amount=amount
        )

    wallet.refresh_from_db()

    return Response({
        "balance": str(wallet.balance),
        "transactions": list(
            WalletEntry.objects.filter(wallet=wallet)
            .order_by("-id")
            .values(
                "id", "kind", "amount",
                "booking_id", "created"
            )[:30]
        )
    })
