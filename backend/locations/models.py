from django.db import models


class LocationTreeSnapshot(models.Model):
    """The whole province → ward hierarchy copied from the live API, kept as one row so a
    restart doesn't trigger another ~80 upstream requests (BACKEND_CHANGES.md §7)."""

    data = models.JSONField()
    etag = models.CharField(max_length=64)
    fetched_at = models.DateTimeField()

    def __str__(self):
        return f'Location tree @ {self.fetched_at:%Y-%m-%d %H:%M}'
