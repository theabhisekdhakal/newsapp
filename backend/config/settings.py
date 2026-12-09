"""Mobile companion API — settings.

A small service that sits *beside* the live Django API (`../../backend`), never in front of
it. It owns only the mobile-only features that would otherwise need changes to the live
backend (see ../README.md). It has its own database and never receives the live
backend's SECRET_KEY: users are identified by asking the live API's `/me/`.
"""

import os
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def env_bool(name: str, default: bool) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {'1', 'true', 'yes', 'on'}


def env_list(name: str, default: str = '') -> list[str]:
    return [v.strip() for v in os.environ.get(name, default).split(',') if v.strip()]


DEBUG = env_bool('DEBUG', False)
SECRET_KEY = os.environ.get('SECRET_KEY', '')
if not SECRET_KEY:
    if not DEBUG:
        raise RuntimeError('SECRET_KEY must be set when DEBUG is off.')
    SECRET_KEY = 'django-insecure-mobile-api-dev-only'

ALLOWED_HOSTS = env_list('ALLOWED_HOSTS', 'localhost,127.0.0.1')
CSRF_TRUSTED_ORIGINS = env_list('CSRF_TRUSTED_ORIGINS')

# The live Django API this service reads from (no trailing slash), e.g.
# https://nepaliawaz.com/api/v1. Only GET requests are ever sent to it.
CORE_API_BASE_URL = os.environ.get('CORE_API_BASE_URL', 'http://127.0.0.1:8000/api/v1').rstrip('/')
CORE_API_TIMEOUT_SECONDS = float(os.environ.get('CORE_API_TIMEOUT_SECONDS', '10'))
# How long a verified bearer token → user id mapping is trusted (the access token itself
# lives 30 min on the live API). Short, so a revoked user drops off quickly.
UPSTREAM_AUTH_CACHE_SECONDS = int(os.environ.get('UPSTREAM_AUTH_CACHE_SECONDS', '300'))
# The location tree is near-static; rebuild it from the live API at most this often.
LOCATION_TREE_MAX_AGE_HOURS = int(os.environ.get('LOCATION_TREE_MAX_AGE_HOURS', '24'))

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'common',
    'appconfig',
    'devices',
    'locations',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

DATABASES = {
    'default': dj_database_url.config(
        default=f'sqlite:///{BASE_DIR / "db.sqlite3"}',
        conn_max_age=60,
    )
}

CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

REST_FRAMEWORK = {
    # Same {success, data|error} envelope as the live API, so the app's apiFetch() reads both.
    'DEFAULT_RENDERER_CLASSES': ['common.renderers.EnvelopeJSONRenderer'],
    'DEFAULT_PARSER_CLASSES': ['rest_framework.parsers.JSONParser'],
    'DEFAULT_AUTHENTICATION_CLASSES': ['common.auth.UpstreamUserAuthentication'],
    'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.AllowAny'],
    'DEFAULT_THROTTLE_CLASSES': ['rest_framework.throttling.ScopedRateThrottle'],
    # Mobile traffic shares carrier-NAT IPs, so per-IP limits stay generous.
    'DEFAULT_THROTTLE_RATES': {'devices': '120/hour'},
}

# Behind nginx / Cloudflare terminating TLS.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = env_bool('SECURE_SSL_REDIRECT', False)
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {'console': {'class': 'logging.StreamHandler'}},
    'root': {'handlers': ['console'], 'level': 'INFO'},
}
