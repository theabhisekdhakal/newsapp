from django.core.management.base import BaseCommand, CommandError

from common import upstream
from locations import services


class Command(BaseCommand):
    help = 'Copy the location tree from the live API (read-only). Safe to run from cron.'

    def handle(self, *args, **options):
        try:
            snapshot = services.refresh()
        except upstream.UpstreamError as exc:
            raise CommandError(f'Could not refresh the location tree: {exc}') from exc
        self.stdout.write(self.style.SUCCESS(f'Location tree {snapshot.etag} ({len(snapshot.data["wards"])} wards)'))
