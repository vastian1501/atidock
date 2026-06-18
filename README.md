# AtiDock

Local development environment for PHP projects — a Docker-based Laragon alternative with automatic virtual hosts, HTTPS everywhere, and a web dashboard to manage services without touching the terminal.

---

## What is AtiDock?

Drop a folder into `www/` and it's immediately available at `https://[folder-name].test` with a green padlock. No manual Nginx config, no certificate warnings, no restarting services.

```
www/
├── myapp/       →  https://myapp.test
├── blog/        →  https://blog.test
└── api/         →  https://api.test
```

The dashboard runs at `http://localhost:9000` and lets you start/stop containers, create databases, stream logs, and more — all from a browser.

---

## Stack

| Service       | Image                       | Default Port         |
|---------------|-----------------------------|----------------------|
| Nginx         | nginx:alpine                | 80 / 443             |
| PHP           | php:8.2-fpm                 | internal             |
| MySQL 8       | mysql:8                     | 3306                 |
| PostgreSQL 16 | postgis/postgis:16-3.4      | 5432                 |
| PHPMyAdmin    | phpmyadmin                  | 8080                 |
| MailPit       | axllent/mailpit             | 8025 (UI) 1025 (SMTP)|
| Dashboard     | node:20-alpine (custom)     | 9000                 |

---

## Prerequisites

| Requirement       | Windows                                                          | macOS                                          |
|-------------------|------------------------------------------------------------------|------------------------------------------------|
| Docker Desktop    | [docs.docker.com/desktop/install/windows-install](https://docs.docker.com/desktop/install/windows-install/) | [docs.docker.com/desktop/install/mac-install](https://docs.docker.com/desktop/install/mac-install/) |
| Git               | [git-scm.com](https://git-scm.com)                             | `brew install git` or Xcode CLT               |
| winget (Windows)  | Pre-installed on Windows 11                                      | —                                              |
| Homebrew (macOS)  | —                                                                | [brew.sh](https://brew.sh)                     |

---

## Setup — Windows

### 1. Clone the repository

```powershell
git clone <repo-url> C:\AtiDock
cd C:\AtiDock
```

### 2. Open PowerShell as Administrator

Press **Win + X** → **Terminal (Admin)** or **Windows PowerShell (Admin)**.

The setup script modifies the hosts file and installs a local CA — both require elevation.

### 3. Allow script execution

Windows blocks unsigned scripts by default. Run this once per session:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Or permanently for the current user (safer than `-Scope LocalMachine`):

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### 4. Run the setup script

```powershell
.\scripts\setup.ps1
```

**What it does:**
1. Verifies Docker Desktop is running
2. Installs `mkcert` via `winget` (skips if already installed)
3. Registers the local CA in the Windows trust store — browsers will trust `*.test` certs
4. Generates `ssl/local.pem` + `ssl/local-key.pem` for `*.test` and `localhost`
5. Adds a `127.0.0.1 <name>.test` entry to `C:\Windows\System32\drivers\etc\hosts` for each folder already in `www/`
6. Copies `.env.example` → `.env` (first run only)
7. Runs `docker compose up -d --build`

### 5. Open the dashboard

```
http://localhost:9000
```

---

### Windows — Troubleshooting

**"running scripts is disabled on this system"**
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

**Docker error: "docker: command not found"**
Install Docker Desktop, start it, and ensure "Add Docker to PATH" was selected during install.

**mkcert not found after install**
Restart the terminal so the updated PATH takes effect, then re-run the script.

**Hosts file not updated**
The script must run as Administrator. Check that the terminal was opened with "Run as administrator".

**Port conflict**
Edit `.env` and change the conflicting port (e.g. `MYSQL_PORT=3307`), then restart:
```powershell
docker compose down
docker compose up -d
```

---

## Setup — macOS

### 1. Clone the repository

```bash
git clone <repo-url> ~/AtiDock
cd ~/AtiDock
```

### 2. Install Homebrew (if missing)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/homebrew/install/HEAD/install.sh)"
```

### 3. Make the script executable

```bash
chmod +x scripts/setup.sh
```

### 4. Run the setup script

```bash
./scripts/setup.sh
```

The script calls `sudo` only when writing to `/etc/hosts` — macOS will prompt for your password at that step.

**What it does:**
1. Verifies Docker Desktop is running
2. Installs `mkcert` + `nss` via Homebrew (skips if already installed)
3. Registers the local CA in the macOS Keychain — browsers will trust `*.test` certs
4. Generates `ssl/local.pem` + `ssl/local-key.pem` for `*.test` and `localhost`
5. Adds `127.0.0.1 <name>.test` to `/etc/hosts` for each folder already in `www/`
6. Copies `.env.example` → `.env` (first run only)
7. Runs `docker compose up -d --build`

### 5. Open the dashboard

```
http://localhost:9000
```

---

### macOS — Troubleshooting

**"Permission denied" when running the script**
```bash
chmod +x scripts/setup.sh
```

**Docker socket not found**
Open Docker Desktop → Settings → Advanced → enable **"Allow the default Docker socket to be used"**.

**mkcert: command not found**
```bash
brew install mkcert nss
```

**Chrome/Safari still shows certificate warning**
Run `mkcert -install` manually after Docker Desktop is fully started, then restart the browser.

**Port conflict**
Edit `.env`, change the port, then:
```bash
docker compose down
docker compose up -d
```

---

## Daily Use

### Add a new PHP project

```
# Windows
mkdir www\myapp

# macOS / Linux
mkdir www/myapp
```

The watcher detects the new folder and generates an Nginx vhost automatically. `https://myapp.test` is live within seconds — no restart required.

For Laravel/Symfony the webroot is auto-detected as `myapp/public/`. Other frameworks use `myapp/` directly.

### Add the hosts entry for a new project

```powershell
# Windows (Administrator PowerShell)
Add-Content C:\Windows\System32\drivers\etc\hosts "`n127.0.0.1 myapp.test"
```

```bash
# macOS / Linux
echo "127.0.0.1 myapp.test" | sudo tee -a /etc/hosts
```

Or use the **"+ hosts"** button in the dashboard → copy the generated command → paste in an elevated terminal.

### Start / Stop services

Dashboard → **Services** tab → click **Start** or **Stop** on any container.

### Create a database

Dashboard → **Databases** tab → fill the quick-create form → choose MySQL or PostgreSQL.

### View logs

Dashboard → **Logs** tab → select a container from the dropdown.

---

## URL Reference

| Service      | URL                          |
|--------------|------------------------------|
| Dashboard    | http://localhost:9000        |
| PHPMyAdmin   | http://localhost:8080        |
| MailPit      | http://localhost:8025        |
| Any project  | https://[folder-name].test   |
| MySQL        | localhost:3306               |
| PostgreSQL   | localhost:5432               |

External tools (DBeaver, TablePlus, MySQL Workbench) connect directly to `localhost:3306` / `localhost:5432` using the credentials in `.env`.

---

## Environment Variables

Copy `.env.example` → `.env` to customize ports and credentials (the setup script does this automatically).

```env
COMPOSE_PROJECT_NAME=atidock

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
NGINX_HTTP_PORT=80
NGINX_HTTPS_PORT=443
MYSQL_PORT=3306
POSTGRES_PORT=5432
PHPMYADMIN_PORT=8080
MAILPIT_PORT=8025
MAILPIT_SMTP_PORT=1025
DASHBOARD_PORT=9000
```

---

## Stopping / Resetting

```bash
# Stop all services (data preserved)
docker compose down

# Stop and delete all data volumes
docker compose down -v

# Rebuild images after code changes
docker compose up -d --build
```

---

## Project Structure

```
.
├── docker-compose.yml
├── .env                         ← your credentials (git-ignored)
├── .env.example                 ← template
├── www/                         ← PHP projects go here
├── config/
│   ├── nginx/
│   │   ├── nginx.conf
│   │   └── vhosts/              ← auto-generated, one file per project
│   ├── php/
│   │   └── php.ini
│   └── mysql/
│       └── my.cnf
├── data/
│   ├── mysql/                   ← persistent MySQL data
│   └── postgres/                ← persistent PostgreSQL data
├── ssl/
│   ├── local.pem                ← mkcert wildcard cert
│   └── local-key.pem
├── dashboard/                   ← Node.js dashboard source
│   └── src/
│       ├── server.js
│       ├── watcher.js
│       ├── docker.js
│       ├── nginx.js
│       ├── db.js
│       └── public/
└── scripts/
    ├── setup.ps1                ← Windows setup
    └── setup.sh                 ← macOS / Linux setup
```
