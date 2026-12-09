from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_control
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import MobileAppConfig


@method_decorator(cache_control(public=True, max_age=300), name='dispatch')
class AppConfigView(APIView):
    """GET /api/v1/app-config/ — public, cacheable for 5 minutes."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        c = MobileAppConfig.load()
        return Response(
            {
                'min_supported_version': {'android': c.min_supported_android, 'ios': c.min_supported_ios},
                'latest_version': {'android': c.latest_android, 'ios': c.latest_ios},
                'update_url': {'android': c.update_url_android, 'ios': c.update_url_ios},
                'maintenance_message': c.maintenance_message,
                'maintenance_message_np': c.maintenance_message_np,
            }
        )
