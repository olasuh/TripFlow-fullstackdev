#!/bin/sh
set -eu
cd /var/www/html
fail() { echo "STARTUP BLOCKED: $1" >&2; exit 1; }
[ "${APP_ENV:-}" = production ] || fail 'APP_ENV must be production'
[ "${APP_DEBUG:-}" = false ] || fail 'APP_DEBUG must be false'
[ "${PORT:-8080}" = 8080 ] || fail 'PORT must be 8080'
[ "${DB_CONNECTION:-}" = mysql ] || fail 'MySQL required'
[ "${DB_DATABASE:-}" = railway ] || fail 'Dedicated railway database required'
case "${DB_HOST:-}" in *.railway.internal) ;; *) fail 'Private Railway DB host required';; esac
[ -z "${DB_URL:-}" ] || fail 'Unexpected DB_URL override'
[ -n "${DB_USERNAME:-}" ] && [ -n "${DB_PASSWORD:-}" ] && [ -n "${DB_PORT:-}" ] || fail 'Database variables missing'
[ -n "${RAILWAY_PUBLIC_DOMAIN:-}" ] || fail 'Generate Railway HTTPS domain first'
[ "${RAILWAY_VOLUME_MOUNT_PATH:-}" = /var/www/html/storage ] || fail 'Attach persistent storage volume at /var/www/html/storage'
# Preserve Railway's existing origin during frontend migration.
export APP_URL="https://${RAILWAY_PUBLIC_DOMAIN}"
export FRONTEND_URL="$APP_URL"
export SANCTUM_STATEFUL_DOMAINS="$RAILWAY_PUBLIC_DOMAIN"

# Optional, explicitly trusted Vercel frontend origin.
export VERCEL_FRONTEND_URL="${VERCEL_FRONTEND_URL:-}"

if [ -n "$VERCEL_FRONTEND_URL" ]; then
  printf '%s\n' "$VERCEL_FRONTEND_URL" | grep -Eq '^https://[a-z0-9]([a-z0-9-]*[a-z0-9])?\.vercel\.app$' \
    || fail 'VERCEL_FRONTEND_URL must be an exact HTTPS Vercel origin'

  VERCEL_FRONTEND_HOST="${VERCEL_FRONTEND_URL#https://}"
  export SANCTUM_STATEFUL_DOMAINS="${RAILWAY_PUBLIC_DOMAIN},${VERCEL_FRONTEND_HOST}"
fi
export SESSION_DRIVER=file SESSION_COOKIE=tripflow_session SESSION_SECURE_COOKIE=true SESSION_SAME_SITE=lax SESSION_PATH=/ SESSION_DOMAIN= SESSION_ENCRYPT=false
export CACHE_STORE=file QUEUE_CONNECTION=sync FILESYSTEM_DISK=local
export FILESYSTEM_LOCAL_ROOT=/var/www/html/storage/app/private FILESYSTEM_PUBLIC_ROOT=/var/www/html/storage/app/public
export LOG_CHANNEL=single LOG_LEVEL=warning
php -r '$k=getenv("APP_KEY"); if (!str_starts_with($k?:"","base64:") || strlen(base64_decode(substr($k,7),true)?:"")!==32) {fwrite(STDERR,"Invalid or missing APP_KEY\n");exit(1);}'
mkdir -p storage/app/private storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
chmod 0700 storage/app/private storage/framework/sessions
# Confirm the actual database before applying migrations. Retry only connectivity.
tries=0
until php -r 'try{$pdo=new PDO("mysql:host=".getenv("DB_HOST").";port=".getenv("DB_PORT").";dbname=".getenv("DB_DATABASE"),getenv("DB_USERNAME"),getenv("DB_PASSWORD"),[PDO::ATTR_TIMEOUT=>5]);exit($pdo->query("SELECT DATABASE()")->fetchColumn()==="railway"?0:1);}catch(Throwable $e){exit(1);}'; do
  tries=$((tries+1)); [ "$tries" -lt 15 ] || fail 'Dedicated database unavailable'
  sleep 2
done
runuser -u www-data -- php artisan package:discover --no-interaction
runuser -u www-data -- php artisan migrate --force --no-interaction
printf '%s\n' 'TripFlow academic preview ready; OCR worker not included; manual expense entry available.'
echo "[APACHE MPM CONFIGURATION]"
a2dismod mpm_event mpm_worker || true
rm -f /etc/apache2/mods-enabled/mpm_event.load /etc/apache2/mods-enabled/mpm_event.conf
rm -f /etc/apache2/mods-enabled/mpm_worker.load /etc/apache2/mods-enabled/mpm_worker.conf
a2enmod mpm_prefork
apache2ctl -t
apache2ctl -M
echo "[APACHE CONFIGURATION PASS]"
exec apache2-foreground
