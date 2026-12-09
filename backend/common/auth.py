"""Identify app users without sharing the live backend's signing key.

The app sends the same `Authorization: Bearer <access>` it sends to the live API. We ask the
live API's `/me/` who that is and cache the answer (keyed by a hash of the token, never the
token itself) for a few minutes.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass

from django.conf import settings
from django.core.cache import cache
from rest_framework import exceptions
from rest_framework.authentication import BaseAuthentication, get_authorization_header

from . import upstream


@dataclass(frozen=True)
class UpstreamUser:
    """A live-API user, known only by id. Not a row in this service's database."""

    id: int
    edition: str | None = None
    is_authenticated: bool = True
    is_anonymous: bool = False
    is_active: bool = True
    is_staff: bool = False

    @property
    def pk(self) -> int:
        return self.id


class ServiceUnavailable(exceptions.APIException):
    status_code = 503
    default_detail = 'Account service is temporarily unavailable.'
    default_code = 'upstream_unavailable'


class UpstreamUserAuthentication(BaseAuthentication):
    keyword = b'bearer'

    def authenticate(self, request):
        parts = get_authorization_header(request).split()
        if not parts or parts[0].lower() != self.keyword:
            return None
        if len(parts) != 2:
            raise exceptions.AuthenticationFailed('Invalid Authorization header.')
        token = parts[1].decode('latin-1')

        cache_key = 'upstream-user:' + hashlib.sha256(token.encode()).hexdigest()
        cached = cache.get(cache_key)
        if cached is not None:
            return UpstreamUser(**cached), None

        try:
            me = upstream.get('/me/', token=token)
        except upstream.UpstreamUnauthorized as exc:
            # 401 + WWW-Authenticate makes the app refresh its token and retry once.
            raise exceptions.AuthenticationFailed('Token is invalid or expired.') from exc
        except upstream.UpstreamError as exc:
            raise ServiceUnavailable() from exc

        if not isinstance(me, dict) or 'id' not in me:
            raise ServiceUnavailable()
        identity = {'id': int(me['id']), 'edition': me.get('edition')}
        cache.set(cache_key, identity, settings.UPSTREAM_AUTH_CACHE_SECONDS)
        return UpstreamUser(**identity), None

    def authenticate_header(self, request):
        return 'Bearer'
