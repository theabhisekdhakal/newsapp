"""Push-target registration.

Tokens travel in the request body, never the URL, so they stay out of access logs. Owning the
token is what authorises changing an anonymous device; a device already linked to a user can
only be changed by that user or anonymously (a device whose user signed out).
"""

from rest_framework import status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Device
from .serializers import DeviceSerializer, UnregisterSerializer


def _current_user_id(request):
    user = request.user
    return user.id if getattr(user, 'is_authenticated', False) else None


def _check_owner(device, user_id):
    if device.user_id and user_id and device.user_id != user_id:
        raise PermissionDenied('This device belongs to another account.')


class DeviceRegisterView(APIView):
    """POST /api/v1/devices/ — register or update (upsert by token). Auth optional: signed in
    attaches the device to the user; anonymous detaches it (the reader signed out)."""

    throttle_scope = 'devices'

    def post(self, request):
        data = DeviceSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user_id = _current_user_id(request)
        fields = dict(data.validated_data)
        token = fields.pop('token')

        device = Device.objects.filter(token=token).first()
        if device is None:
            device = Device.objects.create(token=token, user_id=user_id, **fields)
            return Response(DeviceSerializer(device).data, status=status.HTTP_201_CREATED)

        _check_owner(device, user_id)
        for name, value in fields.items():
            setattr(device, name, value)
        device.user_id = user_id
        device.is_active = True
        device.save()
        return Response(DeviceSerializer(device).data)


class DeviceUnregisterView(APIView):
    """POST /api/v1/devices/unregister/ {token} — stop pushes to this device."""

    throttle_scope = 'devices'

    def post(self, request):
        data = UnregisterSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        device = Device.objects.filter(token=data.validated_data['token']).first()
        if device is not None:
            _check_owner(device, _current_user_id(request))
            device.is_active = False
            device.save(update_fields=['is_active', 'last_seen_at'])
        return Response(status=status.HTTP_204_NO_CONTENT)
