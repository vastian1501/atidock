FROM php:8.2-fpm

RUN apt-get update && apt-get install -y \
    libpq-dev \
    libpng-dev \
    libjpeg-dev \
    libwebp-dev \
    libzip-dev \
    libicu-dev \
    libonig-dev \
    msmtp \
    --no-install-recommends && rm -rf /var/lib/apt/lists/*

RUN docker-php-ext-configure gd --with-jpeg --with-webp \
    && docker-php-ext-install \
        pdo_mysql \
        pdo_pgsql \
        mbstring \
        gd \
        zip \
        intl \
        opcache \
        exif \
        bcmath

COPY php.ini /usr/local/etc/php/php.ini
COPY msmtprc /etc/msmtprc
RUN chmod 600 /etc/msmtprc

CMD ["php-fpm"]
