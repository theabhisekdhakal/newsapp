from django.test import TestCase


class AppConfigTests(TestCase):
    def test_returns_defaults_in_envelope(self):
        res = self.client.get('/api/v1/app-config/')
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertTrue(body['success'])
        self.assertEqual(body['data']['min_supported_version'], {'android': '0.1.0', 'ios': '0.1.0'})
        self.assertEqual(body['data']['update_url'], {'android': '', 'ios': ''})
        self.assertIn('max-age=300', res['Cache-Control'])

    def test_health(self):
        res = self.client.get('/api/v1/health/')
        self.assertEqual(res.json(), {'success': True, 'data': {'status': 'ok'}})
