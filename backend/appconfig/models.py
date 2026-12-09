from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models

semver = RegexValidator(r'^\d+\.\d+\.\d+$', 'Use MAJOR.MINOR.PATCH, e.g. 1.2.0')


class MobileAppConfig(models.Model):
    """Single row, edited in /admin/. Drives the app's force-update gate and maintenance banner
    (BACKEND_CHANGES.md §4, hosted here so the live backend stays untouched)."""

    min_supported_android = models.CharField(max_length=20, default='0.1.0', validators=[semver])
    min_supported_ios = models.CharField(max_length=20, default='0.1.0', validators=[semver])
    latest_android = models.CharField(max_length=20, default='0.1.0', validators=[semver])
    latest_ios = models.CharField(max_length=20, default='0.1.0', validators=[semver])
    update_url_android = models.URLField(
        blank=True, default='', help_text='Where "Update" sends Android users: the Play Store page, or the EAS APK link while testing'
    )
    update_url_ios = models.URLField(blank=True, default='', help_text='App Store / TestFlight link')
    maintenance_message = models.TextField(blank=True, default='')
    maintenance_message_np = models.TextField(blank=True, default='')
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'mobile app config'
        verbose_name_plural = 'mobile app config'

    def __str__(self):
        return 'Mobile app config'

    def clean(self):
        if not self.pk and MobileAppConfig.objects.exists():
            raise ValidationError('There is only one config row — edit the existing one.')

    def save(self, *args, **kwargs):
        self.pk = 1
        super().save(*args, **kwargs)

    @classmethod
    def load(cls) -> 'MobileAppConfig':
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj
