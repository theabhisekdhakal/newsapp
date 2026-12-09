from unittest import mock

from django.core.cache import cache
from django.test import TestCase

from common import upstream

from .models import Device

TOKEN = 'ExponentPushToken[abc123]'
BODY = {'token': TOKEN, 'platform': 'android', 'edition': 'ne', 'ward': 42, 'app_version': '0.1.0'}


def me_returns(user_id):
    return mock.patch.object(upstream, 'get', return_value={'id': user_id, 'edition': 'ne'})


class DeviceTests(TestCase):
    def setUp(self):
        cache.clear()

    def test_anonymous_register_then_update(self):
        res = self.client.post('/api/v1/devices/', BODY, content_type='application/json')
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.json()['data']['ward'], 42)

        res = self.client.post('/api/v1/devices/', {**BODY, 'push_news': False}, content_type='application/json')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(Device.objects.count(), 1)
        self.assertFalse(Device.objects.get().push_news)

    def test_signed_in_attaches_user_and_caches_lookup(self):
        with me_returns(7) as get:
            for _ in range(2):
                self.client.post('/api/v1/devices/', BODY, content_type='application/json',
                                 HTTP_AUTHORIZATION='Bearer access-token')
            self.assertEqual(get.call_count, 1)  # second call served from cache
        self.assertEqual(Device.objects.get().user_id, 7)

    def test_other_user_cannot_take_over_device(self):
        Device.objects.create(token=TOKEN, platform='android', edition='ne', user_id=7)
        with me_returns(8):
            res = self.client.post('/api/v1/devices/', BODY, content_type='application/json',
                                   HTTP_AUTHORIZATION='Bearer other-token')
        self.assertEqual(res.status_code, 403)
        self.assertFalse(res.json()['success'])

    def test_rejected_token_is_401_so_the_app_refreshes(self):
        with mock.patch.object(upstream, 'get', side_effect=upstream.UpstreamUnauthorized('no', 401)):
            res = self.client.post('/api/v1/devices/', BODY, content_type='application/json',
                                   HTTP_AUTHORIZATION='Bearer expired')
        self.assertEqual(res.status_code, 401)

    def test_live_api_down_is_503(self):
        with mock.patch.object(upstream, 'get', side_effect=upstream.UpstreamError('down')):
            res = self.client.post('/api/v1/devices/', BODY, content_type='application/json',
                                   HTTP_AUTHORIZATION='Bearer x')
        self.assertEqual(res.status_code, 503)

    def test_unregister(self):
        Device.objects.create(token=TOKEN, platform='android', edition='ne')
        res = self.client.post('/api/v1/devices/unregister/', {'token': TOKEN}, content_type='application/json')
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Device.objects.get().is_active)

    def test_rejects_bad_edition(self):
        res = self.client.post('/api/v1/devices/', {**BODY, 'edition': 'np'}, content_type='application/json')
        self.assertEqual(res.status_code, 400)
