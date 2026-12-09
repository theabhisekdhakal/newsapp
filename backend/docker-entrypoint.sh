#!/bin/sh
set -e

python manage.py migrate --noinput
python manage.py collectstatic --noinput >/dev/null

# Warm the location tree from the live API. Not fatal: the first request retries it.
python manage.py refresh_location_tree || echo "Location tree not warmed; will build on first request."

exec "$@"
