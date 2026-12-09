from django.contrib import admin

from .models import MobileAppConfig


@admin.register(MobileAppConfig)
class MobileAppConfigAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'min_supported_android', 'latest_android', 'updated_at')

    def has_add_permission(self, request):
        return not MobileAppConfig.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
