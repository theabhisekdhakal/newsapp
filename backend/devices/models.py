from django.db import models


class Device(models.Model):
    """A push target (DATABASE.md §3 `devices.Device`). Lives here rather than in the live
    backend. `user_id` and `ward_id` are ids on the live API, not foreign keys: this service
    has its own database."""

    class Provider(models.TextChoices):
        EXPO = 'expo'
        FCM = 'fcm'
        APNS = 'apns'

    class Platform(models.TextChoices):
        ANDROID = 'android'
        IOS = 'ios'

    class Edition(models.TextChoices):
        EN = 'en'
        NE = 'ne'

    token = models.CharField(max_length=255, unique=True)
    provider = models.CharField(max_length=8, choices=Provider.choices, default=Provider.EXPO)
    platform = models.CharField(max_length=8, choices=Platform.choices)
    edition = models.CharField(max_length=2, choices=Edition.choices)
    user_id = models.PositiveBigIntegerField(null=True, blank=True, help_text='Live API user id; null = anonymous')
    ward_id = models.PositiveIntegerField(null=True, blank=True, help_text='Live API ward id')
    app_version = models.CharField(max_length=20, blank=True, default='')
    locale = models.CharField(max_length=10, blank=True, default='')
    push_breaking = models.BooleanField(default=True)
    push_news = models.BooleanField(default=True)
    push_comments = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [
            models.Index(fields=['edition', 'is_active']),
            models.Index(fields=['ward_id']),
            models.Index(fields=['user_id']),
        ]

    def __str__(self):
        return f'{self.platform}/{self.edition} …{self.token[-6:]}'
