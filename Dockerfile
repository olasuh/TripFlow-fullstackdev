FROM node:24-bookworm-slim AS frontend-build
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
ENV VITE_API_BASE_URL=/
RUN npm run build && test -f dist/index.html

FROM php:8.3-apache-bookworm
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
RUN apt-get update && apt-get install -y --no-install-recommends \
    git unzip libicu-dev libzip-dev libpng-dev libjpeg62-turbo-dev libfreetype6-dev \
    && docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install -j2 pdo_mysql intl zip bcmath gd opcache \
    && a2enmod rewrite headers setenvif \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
COPY backend/ ./
RUN mkdir -p bootstrap/cache database/factories database/seeders \
    && composer install --no-dev --prefer-dist --optimize-autoloader --no-scripts --no-plugins --no-interaction \
    && composer check-platform-reqs --no-dev --no-plugins \
    && chown -R www-data:www-data bootstrap/cache
COPY --from=frontend-build /build/frontend/dist/ ./public/
COPY deployment/apache.conf /etc/apache2/sites-available/000-default.conf
COPY deployment/php.ini /usr/local/etc/php/conf.d/tripflow.ini
COPY deployment/start.sh /usr/local/bin/tripflow-start
RUN sed -i 's/^Listen 80$/Listen 8080/' /etc/apache2/ports.conf \
    && chmod 0755 /usr/local/bin/tripflow-start \
    && apache2ctl configtest
EXPOSE 8080
CMD ["/usr/local/bin/tripflow-start"]
