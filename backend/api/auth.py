from rest_framework_simplejwt.authentication import JWTAuthentication
from rest_framework_simplejwt.serializers import (
    TokenObtainPairSerializer,
    TokenRefreshSerializer,
)
from rest_framework_simplejwt.exceptions import InvalidToken
from .operations import config


def verify_epoch(token):
    if token.get("epoch", "") != config().epoch:
        raise InvalidToken("Database restored. Sign in again.")


class Access(JWTAuthentication):
    def get_user(self, validated_token):
        verify_epoch(validated_token)
        return super().get_user(validated_token)


class Login(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["epoch"] = config().epoch
        return token


class Refresh(TokenRefreshSerializer):
    def validate(self, attrs):
        verify_epoch(self.token_class(attrs["refresh"]))
        return super().validate(attrs)
