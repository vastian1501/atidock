# Custom Laragon Docker — Design Spec

**Date:** 2026-06-17  
**Status:** Approved

---

## Overview

Local development environment that replicates Laragon's UX using Docker Compose on Windows 11. Single `docker-compose.yml` with all services, a Node.js dashboard for management, automatic virtual host detection, and local HTTPS via mkcert.

---

## Goals

- Drop-in replacement for Laragon on Windows
- Auto-detect PHP projects in `www/` → virtual host at `https://[name].test`
- HTTPS green everywhere via mkcert wildcard cert
- Web dashboard to start/stop services, manage DBs, view logs
- One-time setup, daily use requires zero CLI

---

## Stack

| Layer | Technology |
|---|---|
| Reverse proxy | Nginx (nginx:alpine) |
| PHP runtime | PHP 8.2-FPM |
| MySQL | MySQL 8 |
| PostgreSQL | postgis/postgis:16-3.4 (PostGIS preinstalled) |
| Mail catcher | MailPit (axllent/mailpit) |
| DB admin | PHPMyAdmin |
| Dashboard backend | Node.js 20 + Express + dockerode + socket.io + chokidar |
| Dashboard frontend | HTML/CSS/JS vanilla (no build step) |
| SSL | mkcert — wildcard `*.test` + `localhost` |

---

## Directory Structure

```
laragon-docker/
├── docker-compose.yml
├── .env                        ← credentials + port config
├── www/                        ← PHP projects (auto-detected)
│   └── myapp/                  → https://myapp.test
├── config/
│   ├── nginx/
│   │   ├── nginx.conf
│   │   └── vhosts/             ← auto-generated, one file per project
│   ├── php/
│   │   └── php.ini
│   ├── mysql/
│   │   └── my.cnf
│   └── postgres/
├── data/
│   ├── mysql/                  ← persistent MySQL data
│   └── postgres/               ← persistent PostgreSQL data
├── ssl/
│   ├── local.pem               ← mkcert wildcard cert
│   └── local-key.pem
├── dashboard/
│   ├── package.json
│   └── src/
│       ├── server.js           ← Express entry point
│       ├── watcher.js          ← chokidar: watches www/, triggers vhost gen
│       ├── docker.js           ← dockerode: start/stop/logs/status
│       ├── nginx.js            ← generates vhost configs + nginx reload
│       ├── db.js               ← mysql2 + pg: list DBs, users, create DB
│       └── public/
│           ├── index.html
│           ├── app.js          ← socket.io client, UI logic
│           └── style.css
└── scripts/
    └── setup.ps1               ← one-time setup: mkcert + hosts file + docker up
```

---

## Services & Ports

| Container | Image | External Port |
|---|---|---|
| nginx | nginx:alpine | 80, 443 |
| php-fpm | php:8.2-fpm | internal only |
| mysql | mysql:8 | 3306 |
| postgres | postgis/postgis:16-3.4 | 5432 |
| phpmyadmin | phpmyadmin | 8080 |
| mailpit | axllent/mailpit | 8025 (UI), 1025 (SMTP) |
| dashboard | node:20-alpine | 9000 |

All ports configurable via `.env`.

---

## Environment Configuration (.env)

```env
# MySQL
MYSQL_ROOT_PASSWORD=root
MYSQL_DATABASE=laravel
MYSQL_USER=dev
MYSQL_PASSWORD=dev

# PostgreSQL
POSTGRES_DB=myapp
POSTGRES_USER=dev
POSTGRES_PASSWORD=dev

# Ports
MYSQL_PORT=3306
POSTGRES_PORT=5432
PHPMYADMIN_PORT=8080
MAILPIT_PORT=8025
MAILPIT_SMTP_PORT=1025
DASHBOARD_PORT=9000
```

---

## SSL — mkcert Setup

Runs once via `setup.ps1`:

1. Install mkcert via `winget install FiloSottile.mkcert`
2. `mkcert -install` — registers local CA in Windows trust store
3. `mkcert "*.test" localhost` — outputs `ssl/local.pem` + `ssl/local-key.pem`
4. Appends `127.0.0.1 *.test` to `C:\Windows\System32\drivers\etc\hosts`
5. `docker compose up -d`

Result: any `https://*.test` URL shows green padlock in all browsers.

---

## Virtual Host Auto-Detection

**Trigger:** `chokidar` watches `www/` for `addDir` and `unlinkDir` events (direct subdirectories only, depth = 1).

**On new folder `www/myapp`:**
1. Check if `www/myapp/public/` exists → use as webroot (Laravel/Symfony)
2. Otherwise use `www/myapp/` as webroot (WordPress, legacy)
3. Generate `config/nginx/vhosts/myapp.conf`
4. Call `docker exec nginx nginx -s reload`
5. Emit WebSocket event to dashboard — project list updates in real time

**On folder removed:**
1. Delete `config/nginx/vhosts/myapp.conf`
2. Reload nginx

**Generated vhost template:**
```nginx
server {
    listen 443 ssl;
    server_name myapp.test;
    root /var/www/myapp[/public];
    index index.php index.html;
    ssl_certificate /etc/ssl/local.pem;
    ssl_certificate_key /etc/ssl/local-key.pem;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \.php$ {
        fastcgi_pass php-fpm:9000;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        include fastcgi_params;
    }
}

server {
    listen 80;
    server_name myapp.test;
    return 301 https://$host$request_uri;
}
```

---

## Dashboard GUI

### Backend (Express)

| Route | Description |
|---|---|
| `GET /api/services` | List all containers + status + ports |
| `POST /api/services/:name/start` | Start a container |
| `POST /api/services/:name/stop` | Stop a container |
| `GET /api/projects` | List `www/` subdirectories |
| `GET /api/databases` | List MySQL + PostgreSQL DBs and users |
| `POST /api/databases` | Create a new DB (MySQL or PostgreSQL) |
| `GET /api/php-info` | PHP version + loaded extensions |
| `WS /` | socket.io: service status updates + log streaming |

### Frontend Views

**1. Services**
- Card per container: name, status badge (green/red), port, Start/Stop button
- Status updates in real time via WebSocket — no page reload
- Quick-link buttons: PHPMyAdmin, MailPit

**2. Projects**
- Auto-populated from `www/` folder
- Per project: name, URL (`https://name.test`), open-in-browser button
- Badge: Laravel/Symfony (has `/public`) vs generic

**3. Databases**
- MySQL section: list DBs + users, "Open in PHPMyAdmin" per DB
- PostgreSQL section: list DBs + users + active extensions
- Quick-create form: name, engine (MySQL/PostgreSQL), optional user, PostGIS checkbox (PostgreSQL only)

**4. Logs**
- Container selector dropdown
- Real-time log stream via WebSocket (last 200 lines + live scroll)

**5. PHP Info**
- Active PHP version
- Loaded extensions list
- php.ini path

**6. Ports**
- Summary table of all exposed ports across all services

---

## Setup Flow (Daily Use)

**First time:**
```
.\scripts\setup.ps1
→ opens http://localhost:9000
```

**New project:**
```
Create folder: www\myapp
→ https://myapp.test live in seconds (no restart needed)
```

**Start/Stop services:**
```
Dashboard → Services tab → click Start/Stop
```

**New database:**
```
Dashboard → Databases tab → Quick-create form
```

---

## URL Reference

| Service | URL |
|---|---|
| Dashboard | `http://localhost:9000` |
| Any project | `https://[folder-name].test` |
| PHPMyAdmin | `http://localhost:8080` |
| MailPit | `http://localhost:8025` |
| MySQL | `localhost:3306` |
| PostgreSQL | `localhost:5432` |

External tools (DBeaver, TablePlus, MySQL Workbench) connect directly to `localhost:3306` / `localhost:5432`.

---

## Out of Scope

- Multiple PHP versions per project (manual container edit if needed)
- Windows system tray icon (pure web dashboard)
- Redis / Memcached (can be added later as optional service)
- CI/CD integration
