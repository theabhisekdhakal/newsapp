from __future__ import annotations

import hashlib
import json
import logging
import threading
from datetime import timedelta

from django.conf import settings
from django.core.cache import cache
from django.db import close_old_connections
from django.utils import timezone

from common import upstream

from .models import LocationTreeSnapshot

logger = logging.getLogger(__name__)
LOCK_KEY = 'location-tree-refresh'
LOCK_SECONDS = 10 * 60

# Same field names as the live serializers (backend/locations/serializers.py), so the app
# reuses its existing Province / District / Municipality / Ward types.
FIELDS = {
    'provinces': ('id', 'name', 'name_np', 'code'),
    'districts': ('id', 'province', 'name', 'name_np', 'code'),
    'municipalities': ('id', 'district', 'name', 'name_np', 'code', 'type', 'total_wards'),
    'wards': ('id', 'municipality', 'ward_number'),
}


def fetch_tree() -> dict:
    """Read all four levels from the live API (GET only)."""
    tree = {}
    for level, keep in FIELDS.items():
        rows = upstream.get_all_pages(f'/locations/{level}/')
        tree[level] = [{k: row.get(k) for k in keep} for row in rows]
    return tree


def refresh() -> LocationTreeSnapshot:
    tree = fetch_tree()
    if not tree['provinces'] or not tree['wards']:
        raise upstream.UpstreamError('Live API returned an empty location tree')
    etag = hashlib.sha256(json.dumps(tree, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:32]
    snapshot, _ = LocationTreeSnapshot.objects.update_or_create(
        pk=1, defaults={'data': tree, 'etag': etag, 'fetched_at': timezone.now()}
    )
    logger.info('Location tree refreshed: %s wards', len(tree['wards']))
    return snapshot


def is_stale(snapshot: LocationTreeSnapshot) -> bool:
    return timezone.now() - snapshot.fetched_at > timedelta(hours=settings.LOCATION_TREE_MAX_AGE_HOURS)


def refresh_in_background() -> None:
    """Rebuild without making the caller wait; the current snapshot is served meanwhile."""
    if not cache.add(LOCK_KEY, 1, LOCK_SECONDS):
        return

    def run():
        try:
            refresh()
        except upstream.UpstreamError:
            logger.warning('Background location tree refresh failed; keeping the old snapshot')
        finally:
            cache.delete(LOCK_KEY)
            close_old_connections()

    threading.Thread(target=run, daemon=True).start()


def get_snapshot() -> LocationTreeSnapshot:
    """The current snapshot. Builds it synchronously only the very first time."""
    snapshot = LocationTreeSnapshot.objects.filter(pk=1).first()
    if snapshot is None:
        return refresh()
    if is_stale(snapshot):
        refresh_in_background()
    return snapshot
