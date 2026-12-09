from datetime import timedelta
from unittest import mock

from django.test import TestCase
from django.utils import timezone

from common import upstream

from . import services
from .models import LocationTreeSnapshot

PAGES = {
    '/locations/provinces/': [{'id': 1, 'name': 'Koshi', 'name_np': 'कोशी', 'code': 'P1', 'extra': 'x'}],
    '/locations/districts/': [{'id': 2, 'province': 1, 'name': 'Jhapa', 'name_np': 'झापा', 'code': 'D1'}],
    '/locations/municipalities/': [
        {'id': 3, 'district': 2, 'name': 'Mechinagar', 'name_np': 'मेचीनगर', 'code': None,
         'type': 'municipality', 'total_wards': 1}
    ],
    '/locations/wards/': [{'id': 4, 'municipality': 3, 'ward_number': 1}],
}


def fake_pages(path, params=None, page_size=100):
    return PAGES[path]


class LocationTreeTests(TestCase):
    def test_builds_once_then_serves_snapshot(self):
        with mock.patch.object(upstream, 'get_all_pages', side_effect=fake_pages) as pages:
            first = self.client.get('/api/v1/locations/tree/')
            second = self.client.get('/api/v1/locations/tree/')
        self.assertEqual(pages.call_count, 4)  # one build, four levels
        self.assertEqual(first.status_code, 200)
        data = second.json()['data']
        self.assertEqual(data['provinces'], [{'id': 1, 'name': 'Koshi', 'name_np': 'कोशी', 'code': 'P1'}])
        self.assertEqual(data['wards'][0]['ward_number'], 1)

    def test_etag_not_modified(self):
        with mock.patch.object(upstream, 'get_all_pages', side_effect=fake_pages):
            etag = self.client.get('/api/v1/locations/tree/')['ETag']
            res = self.client.get('/api/v1/locations/tree/', HTTP_IF_NONE_MATCH=etag)
        self.assertEqual(res.status_code, 304)

    def test_live_api_down_on_first_build_is_503(self):
        with mock.patch.object(upstream, 'get_all_pages', side_effect=upstream.UpstreamError('down')):
            res = self.client.get('/api/v1/locations/tree/')
        self.assertEqual(res.status_code, 503)

    def test_stale_snapshot_still_served_while_refreshing(self):
        LocationTreeSnapshot.objects.create(
            pk=1, data={k: [] for k in services.FIELDS}, etag='old', fetched_at=timezone.now() - timedelta(days=2)
        )
        with mock.patch.object(services, 'refresh_in_background') as bg:
            res = self.client.get('/api/v1/locations/tree/')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()['data']['version'], 'old')
        bg.assert_called_once()
