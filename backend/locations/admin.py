from django.contrib import admin

from .models import LocationTreeSnapshot


@admin.register(LocationTreeSnapshot)
class LocationTreeSnapshotAdmin(admin.ModelAdmin):
    list_display = ('__str__', 'etag', 'fetched_at')
    readonly_fields = ('etag', 'fetched_at')
    exclude = ('data',)
