"""Read-only client for the live Django API.

This service never writes to the live API: every call here is a GET. Bearer tokens are
passed through only to `/me/` and are never logged.
"""

from __future__ import annotations

import logging
from typing import Any

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

_session = requests.Session()
_session.headers.update({'Accept': 'application/json', 'User-Agent': 'nepaliawaz-mobile-api/1'})


class UpstreamError(Exception):
    """The live API could not be reached or answered with an unexpected status."""

    def __init__(self, message: str, status: int | None = None):
        super().__init__(message)
        self.status = status


class UpstreamUnauthorized(UpstreamError):
    """The live API rejected the bearer token (expired, revoked, or forged)."""


def get(path: str, *, params: dict[str, Any] | None = None, token: str | None = None) -> Any:
    """GET `path` from the live API and return the unwrapped `data` of its envelope."""
    url = f'{settings.CORE_API_BASE_URL}{path}'
    headers = {'Authorization': f'Bearer {token}'} if token else {}
    try:
        res = _session.get(url, params=params, headers=headers, timeout=settings.CORE_API_TIMEOUT_SECONDS)
    except requests.RequestException as exc:
        logger.warning('Live API unreachable: GET %s (%s)', path, type(exc).__name__)
        raise UpstreamError('Live API unreachable') from exc

    if res.status_code == 401:
        raise UpstreamUnauthorized('Token rejected by the live API', 401)
    if res.status_code != 200:
        logger.warning('Live API returned %s for GET %s', res.status_code, path)
        raise UpstreamError(f'Live API returned {res.status_code}', res.status_code)

    try:
        body = res.json()
    except ValueError as exc:
        raise UpstreamError('Live API returned non-JSON') from exc
    if isinstance(body, dict) and 'success' in body:
        if not body['success']:
            raise UpstreamError('Live API returned an error envelope', res.status_code)
        return body.get('data')
    return body


def get_all_pages(path: str, params: dict[str, Any] | None = None, page_size: int = 100) -> list[Any]:
    """Follow `{count, next, previous, results}` pagination until the last page."""
    results: list[Any] = []
    page = 1
    while True:
        data = get(path, params={**(params or {}), 'page': page, 'page_size': page_size})
        if isinstance(data, list):  # an unpaginated list endpoint
            return data
        results.extend(data.get('results', []))
        if not data.get('next'):
            return results
        page += 1
