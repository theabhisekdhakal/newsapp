from django.http import HttpResponseNotModified
from rest_framework.response import Response
from rest_framework.views import APIView

from common import upstream
from common.auth import ServiceUnavailable

from . import services


class LocationTreeView(APIView):
    """GET /api/v1/locations/tree/ — every province, district, municipality and ward in one
    response. Supports `If-None-Match`."""

    authentication_classes = []
    permission_classes = []

    def get(self, request):
        try:
            snapshot = services.get_snapshot()
        except upstream.UpstreamError as exc:
            raise ServiceUnavailable('Location data is temporarily unavailable.') from exc

        etag = f'"{snapshot.etag}"'
        if request.headers.get('If-None-Match') == etag:
            return HttpResponseNotModified(headers={'ETag': etag})

        res = Response({**snapshot.data, 'version': snapshot.etag, 'fetched_at': snapshot.fetched_at})
        res['ETag'] = etag
        res['Cache-Control'] = 'public, max-age=3600'
        return res
