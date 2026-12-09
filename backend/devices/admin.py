from django.contrib import admin

from .models import Device


@admin.register(Device)
class DeviceAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'platform', 'edition', 'user_id', 'ward_id', 'app_version', 'is_active', 'last_seen_at')
    list_filter = ('platform', 'edition', 'is_active', 'provider')
    search_fields = ('user_id',)
    readonly_fields = ('created_at', 'last_seen_at')
