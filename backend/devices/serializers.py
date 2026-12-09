from rest_framework import serializers

from .models import Device

PREFERENCE_FIELDS = ('push_breaking', 'push_news', 'push_comments')


class DeviceSerializer(serializers.ModelSerializer):
    # Upsert by token, so drop the model's unique validator (the view handles the existing row).
    token = serializers.CharField(max_length=255)
    ward = serializers.IntegerField(source='ward_id', required=False, allow_null=True, min_value=1)

    class Meta:
        model = Device
        fields = (
            'token', 'provider', 'platform', 'edition', 'ward', 'app_version', 'locale',
            *PREFERENCE_FIELDS, 'is_active', 'last_seen_at',
        )
        read_only_fields = ('is_active', 'last_seen_at')


class UnregisterSerializer(serializers.Serializer):
    token = serializers.CharField(max_length=255)
