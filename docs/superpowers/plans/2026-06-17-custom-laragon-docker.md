# Custom Laragon Docker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a self-hosted Docker-based local development environment replicating Laragon's UX — auto virtual-host detection from `www/`, local HTTPS via mkcert, and a web dashboard for service/DB/log management.

**Architecture:** A single `docker-compose.yml` orchestrates nginx, php:8.2-fpm (custom), mysql:8, postgis/postgis:16-3.4, phpmyadmin, mailpit, and a Node.js dashboard container. The dashboard mounts the Docker socket to control containers via dockerode and watches `www/` with chokidar to auto-generate nginx vhost configs. Frontend is vanilla JS + socket.io for real-time updates.

**Tech Stack:** Docker Compose · nginx:alpine · php:8.2-fpm (custom Dockerfile) · mysql:8 · postgis/postgis:16-3.4 · phpmyadmin · axllent/mailpit · Node.js 20 · Express · dockerode · chokidar · socket.io · mysql2 · pg · Jest · supertest

## Global Constraints

- PHP version: 8.2-fpm (custom Dockerfile adds extensions + msmtp)
- MySQL image: `mysql:8`
- PostgreSQL image: `postgis/postgis:16-3.4`
- Dashboard: `node:20-alpine`, HTTP only on port 9000
- Virtual hosts: `.test` TLD, e.g. `https://myapp.test`
- SSL certs in nginx at `/etc/ssl/local/local.pem` and `/etc/ssl/local/local-key.pem`
- `www/` scanned at depth 1 only — direct subdirectories become virtual hosts
- If `www/name/public/` exists → nginx root = `/var/www/name/public` (Laravel/Symfony)
- Otherwise nginx root = `/var/www/name`
- All ports configurable via `.env`; defaults: MySQL=3306, PostgreSQL=5432, PHPMyAdmin=8080, MailPit=8025, Dashboard=9000

---

### Task 1: Project Scaffold

**Files:**
- Create: `docker-compose.yml`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `www/.gitkeep`
- Create: `data/mysql/.gitkeep`
- Create: `data/postgres/.gitkeep`
- Create: `config/nginx/vhosts/.gitkeep`
- Create: `ssl/.gitkeep`
- Create: `config/mysql/my.cnf`

**Interfaces:**
- Produces: `docker-compose.yml` with services: `nginx`, `php-fpm`, `mysql`, `postgres`, `phpmyadmin`, `mailpit`, `dashboard`

- [ ] **Step 1: Create .gitignore**

```gitignore
.env
data/
ssl/*.pem
ssl/*.key
config/nginx/vhosts/*.conf
node_modules/
```

- [ ] **Step 2: Create .env.example**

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
NGINX_HTTP_PORT=80
NGINX_HTTPS_PORT=443
MYSQL_PORT=3306
POSTGRES_PORT=5432
PHPMYADMIN_PORT=8080
MAILPIT_PORT=8025
MAILPIT_SMTP_PORT=1025
DASHBOARD_PORT=9000
```

- [ ] **Step 3: Create placeholder directories and files**

```powershell
New-Item -ItemType File -Force www/.gitkeep
New-Item -ItemType File -Force data/mysql/.gitkeep
New-Item -ItemType File -Force data/postgres/.gitkeep
New-Item -ItemType File -Force config/nginx/vhosts/.gitkeep
New-Item -ItemType File -Force ssl/.gitkeep
```

- [ ] **Step 4: Create config/mysql/my.cnf**

```ini
[mysqld]
character-set-server = utf8mb4
collation-server = utf8mb4_unicode_ci
default_authentication_plugin = mysql_native_password
```

- [ ] **Step 5: Create docker-compose.yml**

```yaml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    ports:
      - "${NGINX_HTTP_PORT:-80}:80"
      - "${NGINX_HTTPS_PORT:-443}:443"
    volumes:
      - ./config/nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./config/nginx/vhosts:/etc/nginx/vhosts:ro
      - ./www:/var/www:ro
      - ./ssl:/etc/ssl/local:ro
    depends_on:
      - php-fpm
    networks:
      - laragon

  php-fpm:
    build: ./config/php
    volumes:
      - ./www:/var/www
    networks:
      - laragon

  mysql:
    image: mysql:8
    environment:
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:-root}
      MYSQL_DATABASE: ${MYSQL_DATABASE:-laravel}
      MYSQL_USER: ${MYSQL_USER:-dev}
      MYSQL_PASSWORD: ${MYSQL_PASSWORD:-dev}
    ports:
      - "${MYSQL_PORT:-3306}:3306"
    volumes:
      - ./data/mysql:/var/lib/mysql
      - ./config/mysql/my.cnf:/etc/mysql/conf.d/my.cnf:ro
    networks:
      - laragon

  postgres:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-myapp}
      POSTGRES_USER: ${POSTGRES_USER:-dev}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-dev}
    ports:
      - "${POSTGRES_PORT:-5432}:5432"
    volumes:
      - ./data/postgres:/var/lib/postgresql/data
    networks:
      - laragon

  phpmyadmin:
    image: phpmyadmin
    environment:
      PMA_HOST: mysql
      PMA_PORT: 3306
    ports:
      - "${PHPMYADMIN_PORT:-8080}:80"
    depends_on:
      - mysql
    networks:
      - laragon

  mailpit:
    image: axllent/mailpit
    ports:
      - "${MAILPIT_PORT:-8025}:8025"
      - "${MAILPIT_SMTP_PORT:-1025}:1025"
    networks:
      - laragon

  dashboard:
    build: ./dashboard
    ports:
      - "${DASHBOARD_PORT:-9000}:9000"
    volumes:
      - ./www:/var/www
      - ./config/nginx/vhosts:/app/vhosts
      - /var/run/docker.sock:/var/run/docker.sock
    environment:
      MYSQL_HOST: mysql
      MYSQL_PORT: 3306
      MYSQL_ROOT_PASSWORD: ${MYSQL_ROOT_PASSWORD:-root}
      POSTGRES_HOST: postgres
      POSTGRES_PORT: 5432
      POSTGRES_USER: ${POSTGRES_USER:-dev}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-dev}
      WWW_PATH: /var/www
      VHOSTS_PATH: /app/vhosts
      DASHBOARD_PORT: 9000
      COMPOSE_PROJECT_NAME: laragon-docker
    depends_on:
      - nginx
      - mysql
      - postgres
    networks:
      - laragon

networks:
  laragon:
    driver: bridge
```

- [ ] **Step 6: Copy .env from .env.example**

```powershell
Copy-Item .env.example .env
```

- [ ] **Step 7: Commit**

```bash
git add .
git commit -m "chore: project scaffold with docker-compose"
```

---

### Task 2: Nginx + PHP Configs

**Files:**
- Create: `config/nginx/nginx.conf`
- Create: `config/php/Dockerfile`
- Create: `config/php/php.ini`
- Create: `config/php/msmtprc`

**Interfaces:**
- Produces: nginx main config including `/etc/nginx/vhosts/*.conf`
- Produces: PHP 8.2-FPM image with pdo_mysql, pdo_pgsql, mbstring, gd, zip, intl, opcache, exif, bcmath; msmtp routes mail to MailPit

- [ ] **Step 1: Create config/nginx/nginx.conf**

```nginx
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;
    sendfile on;
    keepalive_timeout 65;
    client_max_body_size 64M;

    ssl_certificate /etc/ssl/local/local.pem;
    ssl_certificate_key /etc/ssl/local/local-key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    include /etc/nginx/vhosts/*.conf;
}
```

- [ ] **Step 2: Create config/php/Dockerfile**

```dockerfile
FROM php:8.2-fpm

RUN apt-get update && apt-get install -y \
    libpq-dev \
    libpng-dev \
    libjpeg-dev \
    libwebp-dev \
    libzip-dev \
    libicu-dev \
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
```

- [ ] **Step 3: Create config/php/php.ini**

```ini
[PHP]
display_errors = On
error_reporting = E_ALL
max_execution_time = 300
memory_limit = 256M
upload_max_filesize = 64M
post_max_size = 64M

[Date]
date.timezone = UTC

[mail function]
sendmail_path = /usr/bin/msmtp -t --read-envelope-from
```

- [ ] **Step 4: Create config/php/msmtprc**

```
defaults
auth           off
tls            off
logfile        /var/log/msmtp.log

account        mailpit
host           mailpit
port           1025
from           local@laragon.test

account default : mailpit
```

- [ ] **Step 5: Build PHP image to verify**

```bash
docker build config/php -t laragon-php-test
```

Expected: `Successfully built <hash>` (takes ~2 minutes first run)

- [ ] **Step 6: Commit**

```bash
git add config/
git commit -m "feat: nginx and php-fpm configurations"
```

---

### Task 3: Dashboard Scaffold + Test Setup

**Files:**
- Create: `dashboard/Dockerfile`
- Create: `dashboard/package.json`
- Create: `dashboard/src/server.js`
- Create: `dashboard/jest.config.js`

**Interfaces:**
- Produces: `app` (Express instance) and `startServer(port)` exported from `server.js`
- Produces: `io` (socket.io Server) set on `app` via `app.set('io', io)`

- [ ] **Step 1: Create dashboard/Dockerfile**

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY src/ ./src/

EXPOSE 9000

CMD ["node", "src/server.js"]
```

- [ ] **Step 2: Create dashboard/package.json**

```json
{
  "name": "laragon-dashboard",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "start": "node src/server.js",
    "dev": "node --watch src/server.js",
    "test": "jest --runInBand"
  },
  "dependencies": {
    "chokidar": "^3.6.0",
    "dockerode": "^4.0.2",
    "express": "^4.19.2",
    "mysql2": "^3.11.0",
    "pg": "^8.12.0",
    "socket.io": "^4.7.5"
  },
  "devDependencies": {
    "jest": "^29.7.0",
    "supertest": "^7.0.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

```bash
cd dashboard && npm install
```

Expected: `node_modules/` created, no errors

- [ ] **Step 4: Create dashboard/jest.config.js**

```javascript
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  clearMocks: true,
};
```

- [ ] **Step 5: Create dashboard/src/server.js**

```javascript
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('io', io);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

function startServer(port) {
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

module.exports = { app, server, io, startServer };

if (require.main === module) {
  const { createVhost, removeVhost } = require('./lib/nginx');
  const { startWatcher } = require('./lib/watcher');

  const wwwPath = process.env.WWW_PATH || '/var/www';
  startWatcher(
    wwwPath,
    (name) => createVhost(name).catch(console.error),
    (name) => removeVhost(name).catch(console.error)
  );

  io.on('connection', (socket) => {
    socket.on('subscribe-logs', async (serviceName) => {
      try {
        const { getContainerLogs } = require('./lib/docker');
        const logs = await getContainerLogs(serviceName, 200);
        logs.split('\n').forEach((line) => socket.emit('log-line', line));
      } catch (e) {
        socket.emit('log-line', `Error: ${e.message}`);
      }
    });
  });

  const port = process.env.DASHBOARD_PORT || 9000;
  startServer(port).then(() =>
    console.log(`Dashboard running on http://localhost:${port}`)
  );
}
```

- [ ] **Step 6: Write and run health check test**

Create `dashboard/tests/server.test.js`:

```javascript
const request = require('supertest');
const { app } = require('../src/server');

test('GET /health returns ok', async () => {
  const res = await request(app).get('/health');
  expect(res.status).toBe(200);
  expect(res.body).toEqual({ status: 'ok' });
});
```

```bash
cd dashboard && npm test
```

Expected: `Tests: 1 passed`

- [ ] **Step 7: Commit**

```bash
git add dashboard/
git commit -m "feat: dashboard Node.js scaffold with Express and test setup"
```

---

### Task 4: Docker Service Library + /api/services Routes

**Files:**
- Create: `dashboard/src/lib/docker.js`
- Create: `dashboard/src/routes/services.js`
- Create: `dashboard/tests/lib/docker.test.js`
- Create: `dashboard/tests/routes/services.test.js`
- Modify: `dashboard/src/server.js` (mount route)

**Interfaces:**
- Produces:
  - `listServices()` → `Promise<Array<{name, status, image, ports}>>`
  - `startService(name)` → `Promise<void>`
  - `stopService(name)` → `Promise<void>`
  - `getContainerLogs(name, lines)` → `Promise<string>`
  - `execInContainer(service, cmd)` → `Promise<string>`
  - `GET /api/services` → `[{name, status, image, ports}]`
  - `POST /api/services/:name/start` → `{ok: true}`
  - `POST /api/services/:name/stop` → `{ok: true}`

- [ ] **Step 1: Write failing tests for docker.js**

Create `dashboard/tests/lib/docker.test.js`:

```javascript
jest.mock('dockerode');
const Dockerode = require('dockerode');
const { listServices, startService, stopService, getContainerLogs } = require('../../src/lib/docker');

const mockContainer = (name, state, ports = {}) => ({
  inspect: jest.fn().mockResolvedValue({
    Name: `/${name}`,
    State: { Status: state },
    Config: { Image: 'nginx:alpine' },
    NetworkSettings: { Ports: ports },
  }),
  start: jest.fn().mockResolvedValue({}),
  stop: jest.fn().mockResolvedValue({}),
  logs: jest.fn().mockResolvedValue(Buffer.from('\x01\x00\x00\x00\x00\x00\x00\x05hello')),
});

beforeEach(() => {
  Dockerode.mockClear();
  Dockerode.prototype.listContainers = jest.fn().mockResolvedValue([
    { Id: 'abc1', Names: ['/laragon-docker-nginx-1'] },
    { Id: 'abc2', Names: ['/laragon-docker-mysql-1'] },
  ]);
  Dockerode.prototype.getContainer = jest.fn((id) =>
    id === 'abc1'
      ? mockContainer('laragon-docker-nginx-1', 'running', { '80/tcp': [{ HostPort: '80' }] })
      : mockContainer('laragon-docker-mysql-1', 'running', {})
  );
});

test('listServices returns array with name and status', async () => {
  const services = await listServices();
  expect(services).toHaveLength(2);
  expect(services[0]).toMatchObject({ name: 'nginx', status: 'running' });
});

test('startService calls container.start()', async () => {
  Dockerode.prototype.listContainers.mockResolvedValue([
    { Id: 'abc2', Names: ['/laragon-docker-mysql-1'] },
  ]);
  const container = mockContainer('laragon-docker-mysql-1', 'exited');
  Dockerode.prototype.getContainer = jest.fn().mockReturnValue(container);
  await startService('mysql');
  expect(container.start).toHaveBeenCalled();
});

test('stopService calls container.stop()', async () => {
  Dockerode.prototype.listContainers.mockResolvedValue([
    { Id: 'abc1', Names: ['/laragon-docker-nginx-1'] },
  ]);
  const container = mockContainer('laragon-docker-nginx-1', 'running');
  Dockerode.prototype.getContainer = jest.fn().mockReturnValue(container);
  await stopService('nginx');
  expect(container.stop).toHaveBeenCalled();
});

test('getContainerLogs returns string', async () => {
  Dockerode.prototype.listContainers.mockResolvedValue([
    { Id: 'abc1', Names: ['/laragon-docker-nginx-1'] },
  ]);
  Dockerode.prototype.getContainer = jest.fn().mockReturnValue(
    mockContainer('laragon-docker-nginx-1', 'running')
  );
  const logs = await getContainerLogs('nginx', 50);
  expect(typeof logs).toBe('string');
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=docker.test
```

Expected: FAIL — `Cannot find module '../../src/lib/docker'`

- [ ] **Step 2: Implement dashboard/src/lib/docker.js**

```javascript
const Dockerode = require('dockerode');

const docker = new Dockerode({
  socketPath: process.platform === 'win32' ? '//./pipe/docker_engine' : '/var/run/docker.sock',
});
const PROJECT = process.env.COMPOSE_PROJECT_NAME || 'laragon-docker';

function serviceName(containerName) {
  return containerName
    .replace(/^\//, '')
    .replace(`${PROJECT}-`, '')
    .replace(/-\d+$/, '');
}

async function findContainer(service) {
  const all = await docker.listContainers({ all: true });
  return all.find((c) => c.Names.some((n) => n.includes(`${PROJECT}-${service}-`)));
}

async function listServices() {
  const all = await docker.listContainers({ all: true });
  const project = all.filter((c) => c.Names.some((n) => n.startsWith(`/${PROJECT}-`)));
  return Promise.all(
    project.map(async (c) => {
      const info = await docker.getContainer(c.Id).inspect();
      const ports = Object.entries(info.NetworkSettings.Ports || {})
        .flatMap(([, bindings]) => (bindings || []).map((b) => b.HostPort))
        .filter(Boolean);
      return {
        name: serviceName(info.Name),
        status: info.State.Status,
        image: info.Config.Image,
        ports,
      };
    })
  );
}

async function startService(service) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  await docker.getContainer(c.Id).start();
}

async function stopService(service) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  await docker.getContainer(c.Id).stop();
}

async function getContainerLogs(service, lines = 200) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const buf = await docker.getContainer(c.Id).logs({
    stdout: true,
    stderr: true,
    tail: lines,
  });
  return buf.toString('utf8').replace(/[\x00-\x08\x0b-\x1f]/g, '');
}

async function execInContainer(service, cmd) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const container = docker.getContainer(c.Id);
  const exec = await container.exec({ Cmd: cmd, AttachStdout: true, AttachStderr: true });
  const stream = await exec.start({ hijack: true, stdin: false });
  return new Promise((resolve) => {
    let stdout = '';
    docker.modem.demuxStream(
      stream,
      { write: (chunk) => (stdout += chunk.toString()) },
      process.stderr
    );
    stream.on('end', () => resolve(stdout));
  });
}

module.exports = { listServices, startService, stopService, getContainerLogs, execInContainer };
```

- [ ] **Step 3: Run docker tests**

```bash
cd dashboard && npm test -- --testPathPattern=docker.test
```

Expected: `Tests: 4 passed`

- [ ] **Step 4: Write failing route tests**

Create `dashboard/tests/routes/services.test.js`:

```javascript
jest.mock('../../src/lib/docker');
const request = require('supertest');
const { app } = require('../../src/server');
const docker = require('../../src/lib/docker');

beforeEach(() => {
  docker.listServices.mockResolvedValue([
    { name: 'nginx', status: 'running', ports: ['80', '443'], image: 'nginx:alpine' },
  ]);
  docker.startService.mockResolvedValue();
  docker.stopService.mockResolvedValue();
});

test('GET /api/services returns service list', async () => {
  const res = await request(app).get('/api/services');
  expect(res.status).toBe(200);
  expect(res.body).toHaveLength(1);
  expect(res.body[0].name).toBe('nginx');
});

test('POST /api/services/nginx/start returns ok', async () => {
  const res = await request(app).post('/api/services/nginx/start');
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
  expect(docker.startService).toHaveBeenCalledWith('nginx');
});

test('POST /api/services/nginx/stop returns ok', async () => {
  const res = await request(app).post('/api/services/nginx/stop');
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
  expect(docker.stopService).toHaveBeenCalledWith('nginx');
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=services.test
```

Expected: FAIL — 404 (route not mounted)

- [ ] **Step 5: Create dashboard/src/routes/services.js**

```javascript
const { Router } = require('express');
const { listServices, startService, stopService } = require('../lib/docker');

const router = Router();

router.get('/', async (req, res) => {
  try {
    res.json(await listServices());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/:name/start', async (req, res) => {
  try {
    await startService(req.params.name);
    req.app.get('io').emit('service-update');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/:name/stop', async (req, res) => {
  try {
    await stopService(req.params.name);
    req.app.get('io').emit('service-update');
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
```

- [ ] **Step 6: Mount route in server.js**

Add after `app.set('io', io)` in `dashboard/src/server.js`:

```javascript
const servicesRouter = require('./routes/services');
app.use('/api/services', servicesRouter);
```

- [ ] **Step 7: Run all tests**

```bash
cd dashboard && npm test
```

Expected: all tests pass

- [ ] **Step 8: Commit**

```bash
git add dashboard/
git commit -m "feat: docker service library and /api/services routes"
```

---

### Task 5: Nginx Vhost Generator + File Watcher

**Files:**
- Create: `dashboard/src/lib/nginx.js`
- Create: `dashboard/src/lib/watcher.js`
- Create: `dashboard/tests/lib/nginx.test.js`

**Interfaces:**
- Consumes: `VHOSTS_PATH` env (default `/app/vhosts`), `WWW_PATH` env (default `/var/www`)
- Consumes: `execInContainer` from `docker.js`
- Produces:
  - `generateVhostConfig(name, hasPublic)` → `string`
  - `createVhost(name)` → `Promise<void>`
  - `removeVhost(name)` → `Promise<void>`
  - `startWatcher(wwwPath, onCreate, onRemove)` → chokidar watcher

- [ ] **Step 1: Write failing tests for nginx.js**

Create `dashboard/tests/lib/nginx.test.js`:

```javascript
const { generateVhostConfig } = require('../../src/lib/nginx');

test('contains server_name and ssl listen when hasPublic=true', () => {
  const cfg = generateVhostConfig('myapp', true);
  expect(cfg).toContain('server_name myapp.test');
  expect(cfg).toContain('listen 443 ssl');
  expect(cfg).toContain('/var/www/myapp/public');
  expect(cfg).toContain('fastcgi_pass php-fpm:9000');
});

test('root is project root when hasPublic=false', () => {
  const cfg = generateVhostConfig('myapp', false);
  expect(cfg).toContain('root /var/www/myapp;');
  expect(cfg).not.toContain('/public');
});

test('includes HTTP to HTTPS redirect block', () => {
  const cfg = generateVhostConfig('myapp', false);
  expect(cfg).toContain('listen 80');
  expect(cfg).toContain('return 301 https://');
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=nginx.test
```

Expected: FAIL — `Cannot find module '../../src/lib/nginx'`

- [ ] **Step 2: Implement dashboard/src/lib/nginx.js**

```javascript
const fs = require('fs');
const path = require('path');
const { execInContainer } = require('./docker');

const VHOSTS_PATH = process.env.VHOSTS_PATH || '/app/vhosts';
const WWW_PATH = process.env.WWW_PATH || '/var/www';

function generateVhostConfig(name, hasPublic) {
  const root = hasPublic ? `${WWW_PATH}/${name}/public` : `${WWW_PATH}/${name}`;
  return `server {
    listen 443 ssl;
    server_name ${name}.test;
    root ${root};
    index index.php index.html;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \\.php$ {
        fastcgi_pass php-fpm:9000;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
        include fastcgi_params;
    }
}

server {
    listen 80;
    server_name ${name}.test;
    return 301 https://$host$request_uri;
}`;
}

function hasPublicDir(name) {
  return fs.existsSync(path.join(WWW_PATH, name, 'public'));
}

async function reloadNginx() {
  try {
    await execInContainer('nginx', ['nginx', '-s', 'reload']);
  } catch {
    // nginx may not be running yet during first boot
  }
}

async function createVhost(name) {
  const config = generateVhostConfig(name, hasPublicDir(name));
  fs.writeFileSync(path.join(VHOSTS_PATH, `${name}.conf`), config);
  await reloadNginx();
}

async function removeVhost(name) {
  const confPath = path.join(VHOSTS_PATH, `${name}.conf`);
  if (fs.existsSync(confPath)) fs.unlinkSync(confPath);
  await reloadNginx();
}

module.exports = { generateVhostConfig, createVhost, removeVhost };
```

- [ ] **Step 3: Run nginx tests**

```bash
cd dashboard && npm test -- --testPathPattern=nginx.test
```

Expected: `Tests: 3 passed`

- [ ] **Step 4: Implement dashboard/src/lib/watcher.js**

```javascript
const chokidar = require('chokidar');
const path = require('path');

function startWatcher(wwwPath, onCreate, onRemove) {
  const watcher = chokidar.watch(wwwPath, {
    depth: 0,
    ignoreInitial: false,
    ignored: /(^|[/\\])\../,
  });

  watcher
    .on('addDir', (dirPath) => {
      if (dirPath === wwwPath) return;
      onCreate(path.basename(dirPath));
    })
    .on('unlinkDir', (dirPath) => {
      onRemove(path.basename(dirPath));
    });

  return watcher;
}

module.exports = { startWatcher };
```

- [ ] **Step 5: Run all tests**

```bash
cd dashboard && npm test
```

Expected: all tests pass

- [ ] **Step 6: Commit**

```bash
git add dashboard/
git commit -m "feat: nginx vhost generator and file watcher"
```

---

### Task 6: Database Library + /api/databases Routes

**Files:**
- Create: `dashboard/src/lib/db.js`
- Create: `dashboard/src/routes/databases.js`
- Create: `dashboard/tests/lib/db.test.js`
- Create: `dashboard/tests/routes/databases.test.js`
- Modify: `dashboard/src/server.js` (mount route)

**Interfaces:**
- Produces:
  - `listMysqlDatabases()` → `Promise<Array<{name}>>`
  - `listMysqlUsers()` → `Promise<Array<{user, host}>>`
  - `listPostgresDatabases()` → `Promise<Array<{name}>>`
  - `listPostgresUsers()` → `Promise<Array<{usename}>>`
  - `createMysqlDatabase(name)` → `Promise<void>`
  - `createPostgresDatabase(name, enablePostgis)` → `Promise<void>`
  - `GET /api/databases` → `{mysql:{databases,users}, postgres:{databases,users}}`
  - `POST /api/databases` body `{name, engine, postgis?}` → `{ok: true}`

- [ ] **Step 1: Write failing tests for db.js**

Create `dashboard/tests/lib/db.test.js`:

```javascript
jest.mock('mysql2/promise', () => ({
  createConnection: jest.fn().mockResolvedValue({
    execute: jest.fn()
      .mockResolvedValueOnce([[{ Database: 'information_schema' }, { Database: 'myapp' }]])
      .mockResolvedValueOnce([[{ user: 'root', host: '%' }]]),
    end: jest.fn().mockResolvedValue(),
  }),
}));

jest.mock('pg', () => ({
  Client: jest.fn().mockImplementation(() => ({
    connect: jest.fn().mockResolvedValue(),
    query: jest.fn()
      .mockResolvedValueOnce({ rows: [{ datname: 'myapp' }] })
      .mockResolvedValueOnce({ rows: [{ usename: 'dev' }] }),
    end: jest.fn().mockResolvedValue(),
  })),
}));

const { listMysqlDatabases, listMysqlUsers, listPostgresDatabases, listPostgresUsers } = require('../../src/lib/db');

test('listMysqlDatabases filters system databases', async () => {
  const dbs = await listMysqlDatabases();
  expect(dbs).toEqual([{ name: 'myapp' }]);
});

test('listMysqlUsers returns array with user and host', async () => {
  const users = await listMysqlUsers();
  expect(users[0]).toMatchObject({ user: 'root', host: '%' });
});

test('listPostgresDatabases returns array with name', async () => {
  const dbs = await listPostgresDatabases();
  expect(dbs[0]).toMatchObject({ name: 'myapp' });
});

test('listPostgresUsers returns array with usename', async () => {
  const users = await listPostgresUsers();
  expect(users[0]).toMatchObject({ usename: 'dev' });
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=db.test
```

Expected: FAIL — module not found

- [ ] **Step 2: Implement dashboard/src/lib/db.js**

```javascript
const mysql = require('mysql2/promise');
const { Client } = require('pg');

const MYSQL_SYSTEM_DBS = ['information_schema', 'performance_schema', 'mysql', 'sys'];

function mysqlConn() {
  return mysql.createConnection({
    host: process.env.MYSQL_HOST || 'mysql',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    user: 'root',
    password: process.env.MYSQL_ROOT_PASSWORD || 'root',
  });
}

function pgConn(database = 'postgres') {
  return new Client({
    host: process.env.POSTGRES_HOST || 'postgres',
    port: parseInt(process.env.POSTGRES_PORT || '5432'),
    user: process.env.POSTGRES_USER || 'dev',
    password: process.env.POSTGRES_PASSWORD || 'dev',
    database,
  });
}

async function listMysqlDatabases() {
  const conn = await mysqlConn();
  const [rows] = await conn.execute('SHOW DATABASES');
  await conn.end();
  return rows
    .filter((r) => !MYSQL_SYSTEM_DBS.includes(r.Database))
    .map((r) => ({ name: r.Database }));
}

async function listMysqlUsers() {
  const conn = await mysqlConn();
  const [rows] = await conn.execute("SELECT user, host FROM mysql.user WHERE user != ''");
  await conn.end();
  return rows;
}

async function listPostgresDatabases() {
  const client = pgConn();
  await client.connect();
  const { rows } = await client.query(
    "SELECT datname FROM pg_database WHERE datistemplate = false AND datname NOT IN ('postgres')"
  );
  await client.end();
  return rows.map((r) => ({ name: r.datname }));
}

async function listPostgresUsers() {
  const client = pgConn();
  await client.connect();
  const { rows } = await client.query('SELECT usename FROM pg_user');
  await client.end();
  return rows;
}

async function createMysqlDatabase(name) {
  const conn = await mysqlConn();
  await conn.execute(
    `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
}

async function createPostgresDatabase(name, enablePostgis = false) {
  const client = pgConn();
  await client.connect();
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();

  if (enablePostgis) {
    const dbClient = pgConn(name);
    await dbClient.connect();
    await dbClient.query('CREATE EXTENSION IF NOT EXISTS postgis');
    await dbClient.end();
  }
}

module.exports = {
  listMysqlDatabases,
  listMysqlUsers,
  listPostgresDatabases,
  listPostgresUsers,
  createMysqlDatabase,
  createPostgresDatabase,
};
```

- [ ] **Step 3: Run db tests**

```bash
cd dashboard && npm test -- --testPathPattern=db.test
```

Expected: `Tests: 4 passed`

- [ ] **Step 4: Write failing route tests**

Create `dashboard/tests/routes/databases.test.js`:

```javascript
jest.mock('../../src/lib/db');
const request = require('supertest');
const { app } = require('../../src/server');
const db = require('../../src/lib/db');

beforeEach(() => {
  db.listMysqlDatabases.mockResolvedValue([{ name: 'myapp' }]);
  db.listMysqlUsers.mockResolvedValue([{ user: 'root', host: '%' }]);
  db.listPostgresDatabases.mockResolvedValue([{ name: 'myapp' }]);
  db.listPostgresUsers.mockResolvedValue([{ usename: 'dev' }]);
  db.createMysqlDatabase.mockResolvedValue();
  db.createPostgresDatabase.mockResolvedValue();
});

test('GET /api/databases returns mysql and postgres sections', async () => {
  const res = await request(app).get('/api/databases');
  expect(res.status).toBe(200);
  expect(res.body.mysql.databases).toEqual([{ name: 'myapp' }]);
  expect(res.body.postgres.users).toEqual([{ usename: 'dev' }]);
});

test('POST /api/databases with engine=mysql calls createMysqlDatabase', async () => {
  const res = await request(app)
    .post('/api/databases')
    .send({ name: 'newdb', engine: 'mysql' });
  expect(res.status).toBe(200);
  expect(res.body.ok).toBe(true);
  expect(db.createMysqlDatabase).toHaveBeenCalledWith('newdb');
});

test('POST /api/databases with engine=postgres and postgis=true calls createPostgresDatabase(name, true)', async () => {
  const res = await request(app)
    .post('/api/databases')
    .send({ name: 'geoapp', engine: 'postgres', postgis: true });
  expect(res.status).toBe(200);
  expect(db.createPostgresDatabase).toHaveBeenCalledWith('geoapp', true);
});

test('POST /api/databases returns 400 when name missing', async () => {
  const res = await request(app).post('/api/databases').send({ engine: 'mysql' });
  expect(res.status).toBe(400);
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=databases.test
```

Expected: FAIL — 404

- [ ] **Step 5: Create dashboard/src/routes/databases.js**

```javascript
const { Router } = require('express');
const {
  listMysqlDatabases,
  listMysqlUsers,
  listPostgresDatabases,
  listPostgresUsers,
  createMysqlDatabase,
  createPostgresDatabase,
} = require('../lib/db');

const router = Router();

router.get('/', async (req, res) => {
  try {
    const [mysqlDbs, mysqlUsers, pgDbs, pgUsers] = await Promise.all([
      listMysqlDatabases(),
      listMysqlUsers(),
      listPostgresDatabases(),
      listPostgresUsers(),
    ]);
    res.json({
      mysql: { databases: mysqlDbs, users: mysqlUsers },
      postgres: { databases: pgDbs, users: pgUsers },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/', async (req, res) => {
  const { name, engine, postgis = false } = req.body;
  if (!name || !engine) return res.status(400).json({ error: 'name and engine required' });
  try {
    if (engine === 'mysql') await createMysqlDatabase(name);
    else if (engine === 'postgres') await createPostgresDatabase(name, postgis);
    else return res.status(400).json({ error: 'engine must be mysql or postgres' });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
```

- [ ] **Step 6: Mount route in server.js**

Add after the services router line in `dashboard/src/server.js`:

```javascript
const databasesRouter = require('./routes/databases');
app.use('/api/databases', databasesRouter);
```

- [ ] **Step 7: Run all tests**

```bash
cd dashboard && npm test
```

Expected: all tests pass

- [ ] **Step 8: Commit**

```bash
git add dashboard/
git commit -m "feat: database library and /api/databases routes"
```

---

### Task 7: Projects, PHP Info + Ports Routes

**Files:**
- Create: `dashboard/src/routes/projects.js`
- Create: `dashboard/src/routes/info.js`
- Create: `dashboard/tests/routes/projects.test.js`
- Modify: `dashboard/src/server.js` (mount routes)

**Interfaces:**
- Produces:
  - `GET /api/projects` → `[{name, url, hasPublic}]`
  - `GET /api/info/php` → `{version, extensions}`
  - `GET /api/info/ports` → `[{service, ports}]`

- [ ] **Step 1: Write failing test for projects route**

Create `dashboard/tests/routes/projects.test.js`:

```javascript
jest.mock('fs');
const request = require('supertest');
const { app } = require('../../src/server');
const fs = require('fs');

beforeEach(() => {
  process.env.WWW_PATH = '/var/www';
  fs.readdirSync.mockReturnValue([
    { name: 'myapp', isDirectory: () => true },
    { name: '.gitkeep', isDirectory: () => false },
  ]);
  fs.existsSync.mockImplementation((p) => p === '/var/www/myapp/public');
});

test('GET /api/projects returns project list with hasPublic', async () => {
  const res = await request(app).get('/api/projects');
  expect(res.status).toBe(200);
  expect(res.body).toHaveLength(1);
  expect(res.body[0]).toMatchObject({
    name: 'myapp',
    url: 'https://myapp.test',
    hasPublic: true,
  });
});
```

Run to confirm FAIL:

```bash
cd dashboard && npm test -- --testPathPattern=projects.test
```

Expected: FAIL — 404

- [ ] **Step 2: Create dashboard/src/routes/projects.js**

```javascript
const { Router } = require('express');
const fs = require('fs');
const path = require('path');

const router = Router();

router.get('/', (req, res) => {
  const wwwPath = process.env.WWW_PATH || '/var/www';
  try {
    const entries = fs.readdirSync(wwwPath, { withFileTypes: true });
    const projects = entries
      .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
      .map((e) => ({
        name: e.name,
        url: `https://${e.name}.test`,
        hasPublic: fs.existsSync(path.join(wwwPath, e.name, 'public')),
      }));
    res.json(projects);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
```

- [ ] **Step 3: Create dashboard/src/routes/info.js**

```javascript
const { Router } = require('express');
const { listServices, execInContainer } = require('../lib/docker');

const router = Router();

router.get('/php', async (req, res) => {
  try {
    const version = await execInContainer('php-fpm', ['php', '-r', 'echo PHP_VERSION;']);
    const extStr = await execInContainer('php-fpm', [
      'php',
      '-r',
      "echo implode(',', get_loaded_extensions());",
    ]);
    res.json({ version: version.trim(), extensions: extStr.trim().split(',').sort() });
  } catch {
    res.json({ version: 'unavailable', extensions: [] });
  }
});

router.get('/ports', async (req, res) => {
  try {
    const services = await listServices();
    res.json(services.map((s) => ({ service: s.name, ports: s.ports })));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
```

- [ ] **Step 4: Mount routes in server.js**

Add after the databases router line:

```javascript
const projectsRouter = require('./routes/projects');
const infoRouter = require('./routes/info');
app.use('/api/projects', projectsRouter);
app.use('/api/info', infoRouter);
```

- [ ] **Step 5: Run all tests**

```bash
cd dashboard && npm test
```

Expected: all tests pass

- [ ] **Step 6: Commit**

```bash
git add dashboard/
git commit -m "feat: projects, php-info and ports routes"
```

---

### Task 8: Frontend — HTML Shell + Services + Projects Views

**Files:**
- Create: `dashboard/src/public/index.html`
- Create: `dashboard/src/public/style.css`
- Create: `dashboard/src/public/app.js`

**Interfaces:**
- Consumes: `GET /api/services`, `POST /api/services/:name/start|stop`, `GET /api/projects`, `socket.io service-update` event

- [ ] **Step 1: Create dashboard/src/public/index.html**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Laragon Dashboard</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header>
    <h1>Laragon Dashboard</h1>
    <nav>
      <button class="tab-btn active" data-tab="services">Services</button>
      <button class="tab-btn" data-tab="projects">Projects</button>
      <button class="tab-btn" data-tab="databases">Databases</button>
      <button class="tab-btn" data-tab="logs">Logs</button>
      <button class="tab-btn" data-tab="info">PHP Info</button>
      <button class="tab-btn" data-tab="ports">Ports</button>
    </nav>
  </header>
  <main>
    <section id="tab-services" class="tab active"></section>
    <section id="tab-projects" class="tab"></section>
    <section id="tab-databases" class="tab"></section>
    <section id="tab-logs" class="tab"></section>
    <section id="tab-info" class="tab"></section>
    <section id="tab-ports" class="tab"></section>
  </main>
  <script src="/socket.io/socket.io.js"></script>
  <script src="/app.js"></script>
</body>
</html>
```

- [ ] **Step 2: Create dashboard/src/public/style.css**

```css
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

body {
  font-family: system-ui, sans-serif;
  background: #0f1117;
  color: #e2e8f0;
  min-height: 100vh;
}

header {
  background: #1a1d2e;
  border-bottom: 1px solid #2d3148;
  padding: 1rem 2rem;
  display: flex;
  align-items: center;
  gap: 2rem;
}

h1 { font-size: 1.25rem; color: #7c83ff; font-weight: 700; }

nav { display: flex; gap: 0.5rem; flex-wrap: wrap; }

.tab-btn {
  background: transparent;
  border: 1px solid #2d3148;
  color: #94a3b8;
  padding: 0.4rem 1rem;
  border-radius: 6px;
  cursor: pointer;
  font-size: 0.875rem;
  transition: all 0.15s;
}
.tab-btn:hover { border-color: #7c83ff; color: #e2e8f0; }
.tab-btn.active { background: #7c83ff; border-color: #7c83ff; color: #fff; }

main { padding: 2rem; }
.tab { display: none; }
.tab.active { display: block; }

.cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }

.card {
  background: #1a1d2e;
  border: 1px solid #2d3148;
  border-radius: 10px;
  padding: 1.25rem;
}

.card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.75rem; }
.card-title { font-weight: 600; font-size: 0.95rem; }

.badge {
  font-size: 0.7rem;
  padding: 0.2rem 0.6rem;
  border-radius: 20px;
  font-weight: 600;
  text-transform: uppercase;
}
.badge-running { background: #064e3b; color: #6ee7b7; }
.badge-exited, .badge-stopped { background: #4c1d1d; color: #fca5a5; }
.badge-laravel { background: #1e3a5f; color: #93c5fd; }

.card-meta { font-size: 0.8rem; color: #64748b; margin-bottom: 1rem; }

.btn {
  border: none;
  border-radius: 6px;
  padding: 0.4rem 0.9rem;
  cursor: pointer;
  font-size: 0.8rem;
  font-weight: 600;
  transition: opacity 0.15s;
  text-decoration: none;
  display: inline-block;
}
.btn:hover { opacity: 0.85; }
.btn-start  { background: #065f46; color: #6ee7b7; }
.btn-stop   { background: #4c1d1d; color: #fca5a5; }
.btn-link   { background: #1e3a5f; color: #93c5fd; }
.btn-primary { background: #7c83ff; color: #fff; }

.btn-row { display: flex; gap: 0.5rem; flex-wrap: wrap; }

table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
th, td { text-align: left; padding: 0.6rem 0.8rem; font-size: 0.875rem; border-bottom: 1px solid #2d3148; }
th { color: #7c83ff; font-weight: 600; }

.form-row { display: flex; gap: 1rem; align-items: flex-end; margin-top: 1.5rem; flex-wrap: wrap; }
.form-group { display: flex; flex-direction: column; gap: 0.3rem; }
label { font-size: 0.8rem; color: #94a3b8; }
input, select {
  background: #0f1117;
  border: 1px solid #2d3148;
  color: #e2e8f0;
  padding: 0.4rem 0.7rem;
  border-radius: 6px;
  font-size: 0.875rem;
}
input:focus, select:focus { outline: none; border-color: #7c83ff; }

#log-output {
  background: #0a0c14;
  border: 1px solid #2d3148;
  border-radius: 8px;
  padding: 1rem;
  font-family: monospace;
  font-size: 0.8rem;
  height: 420px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-all;
  color: #a0aec0;
  margin-top: 1rem;
}

.subsection { margin-bottom: 2rem; }
h3 { font-size: 0.9rem; color: #7c83ff; margin-bottom: 0.5rem; }
.msg-ok { color: #6ee7b7; font-size: 0.8rem; margin-top: 0.5rem; }
.msg-err { color: #fca5a5; font-size: 0.8rem; margin-top: 0.5rem; }
```

- [ ] **Step 3: Create dashboard/src/public/app.js**

```javascript
const socket = io();

// Tab navigation
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    const loaders = {
      services: loadServices,
      projects: loadProjects,
      databases: loadDatabases,
      logs: loadLogSelector,
      info: loadPhpInfo,
      ports: loadPorts,
    };
    if (loaders[btn.dataset.tab]) loaders[btn.dataset.tab]();
  });
});

// ── Services ────────────────────────────────────────────────────────────────

async function loadServices() {
  const tab = document.getElementById('tab-services');
  const services = await fetch('/api/services').then((r) => r.json());
  tab.innerHTML = `<div class="cards">${services.map(serviceCard).join('')}</div>`;
  tab.querySelectorAll('.btn-start').forEach((btn) =>
    btn.addEventListener('click', () => toggleService(btn.dataset.name, 'start'))
  );
  tab.querySelectorAll('.btn-stop').forEach((btn) =>
    btn.addEventListener('click', () => toggleService(btn.dataset.name, 'stop'))
  );
}

function serviceCard(s) {
  const badge = `<span class="badge badge-${s.status}">${s.status}</span>`;
  const action =
    s.status === 'running'
      ? `<button class="btn btn-stop" data-name="${s.name}">Stop</button>`
      : `<button class="btn btn-start" data-name="${s.name}">Start</button>`;
  const links = [];
  if (s.name === 'phpmyadmin') links.push(`<a href="http://localhost:8080" target="_blank" class="btn btn-link">Open</a>`);
  if (s.name === 'mailpit') links.push(`<a href="http://localhost:8025" target="_blank" class="btn btn-link">Open</a>`);
  return `<div class="card">
    <div class="card-header"><span class="card-title">${s.name}</span>${badge}</div>
    <div class="card-meta">${s.image} · ports: ${s.ports.join(', ') || '—'}</div>
    <div class="btn-row">${action}${links.join('')}</div>
  </div>`;
}

async function toggleService(name, action) {
  await fetch(`/api/services/${name}/${action}`, { method: 'POST' });
  loadServices();
}

socket.on('service-update', () => {
  if (document.querySelector('.tab-btn[data-tab="services"]').classList.contains('active')) {
    loadServices();
  }
});

// ── Projects ─────────────────────────────────────────────────────────────────

async function loadProjects() {
  const tab = document.getElementById('tab-projects');
  const projects = await fetch('/api/projects').then((r) => r.json());
  if (!projects.length) {
    tab.innerHTML = '<p style="color:#64748b;margin-top:1rem">No projects yet. Create a folder inside <code>www/</code>.</p>';
    return;
  }
  tab.innerHTML = `<div class="cards">${projects.map(projectCard).join('')}</div>`;
}

function projectCard(p) {
  const label = p.hasPublic ? 'Laravel/Symfony' : 'Generic';
  return `<div class="card">
    <div class="card-header"><span class="card-title">${p.name}</span><span class="badge badge-laravel">${label}</span></div>
    <div class="card-meta">${p.url}</div>
    <div class="btn-row"><a href="${p.url}" target="_blank" class="btn btn-link">Open</a></div>
  </div>`;
}

// ── Databases ────────────────────────────────────────────────────────────────

async function loadDatabases() {
  const tab = document.getElementById('tab-databases');
  const data = await fetch('/api/databases').then((r) => r.json());

  tab.innerHTML = `
    <div class="subsection">
      <h3>MySQL — Databases</h3>
      <table>
        <thead><tr><th>Name</th><th></th></tr></thead>
        <tbody>${(data.mysql.databases || []).map((d) =>
          `<tr><td>${d.name}</td><td><a href="http://localhost:8080/index.php?db=${d.name}" target="_blank" class="btn btn-link" style="font-size:0.75rem;padding:0.2rem 0.6rem">PHPMyAdmin</a></td></tr>`
        ).join('')}</tbody>
      </table>
      <h3 style="margin-top:1rem">MySQL — Users</h3>
      <table>
        <thead><tr><th>User</th><th>Host</th></tr></thead>
        <tbody>${(data.mysql.users || []).map((u) => `<tr><td>${u.user}</td><td>${u.host}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="subsection">
      <h3>PostgreSQL — Databases</h3>
      <table>
        <thead><tr><th>Name</th></tr></thead>
        <tbody>${(data.postgres.databases || []).map((d) => `<tr><td>${d.name}</td></tr>`).join('')}</tbody>
      </table>
      <h3 style="margin-top:1rem">PostgreSQL — Users</h3>
      <table>
        <thead><tr><th>User</th></tr></thead>
        <tbody>${(data.postgres.users || []).map((u) => `<tr><td>${u.usename}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="subsection">
      <h3>Quick Create Database</h3>
      <form id="create-db-form" class="form-row">
        <div class="form-group">
          <label>Name</label>
          <input type="text" id="db-name" placeholder="my_database" required>
        </div>
        <div class="form-group">
          <label>Engine</label>
          <select id="db-engine">
            <option value="mysql">MySQL</option>
            <option value="postgres">PostgreSQL</option>
          </select>
        </div>
        <div class="form-group" id="postgis-group" style="display:none">
          <label style="flex-direction:row;gap:0.4rem;align-items:center">
            <input type="checkbox" id="db-postgis"> Enable PostGIS
          </label>
        </div>
        <div class="form-group">
          <label>&nbsp;</label>
          <button type="submit" class="btn btn-primary">Create</button>
        </div>
      </form>
      <div id="db-msg"></div>
    </div>`;

  document.getElementById('db-engine').addEventListener('change', (e) => {
    document.getElementById('postgis-group').style.display =
      e.target.value === 'postgres' ? 'flex' : 'none';
  });

  document.getElementById('create-db-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('db-msg');
    const body = {
      name: document.getElementById('db-name').value.trim(),
      engine: document.getElementById('db-engine').value,
      postgis: document.getElementById('db-postgis').checked,
    };
    const res = await fetch('/api/databases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    msg.className = json.ok ? 'msg-ok' : 'msg-err';
    msg.textContent = json.ok ? `"${body.name}" created.` : `Error: ${json.error}`;
    if (json.ok) setTimeout(loadDatabases, 800);
  });
}

// ── Logs ─────────────────────────────────────────────────────────────────────

async function loadLogSelector() {
  const tab = document.getElementById('tab-logs');
  const services = await fetch('/api/services').then((r) => r.json());
  tab.innerHTML = `
    <div class="form-row">
      <div class="form-group">
        <label>Container</label>
        <select id="log-select">
          ${services.map((s) => `<option value="${s.name}">${s.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group" style="justify-content:flex-end">
        <button class="btn btn-primary" id="log-btn">Load Logs</button>
      </div>
    </div>
    <div id="log-output"></div>`;

  document.getElementById('log-btn').addEventListener('click', () => {
    const name = document.getElementById('log-select').value;
    document.getElementById('log-output').textContent = '';
    socket.emit('subscribe-logs', name);
  });
}

socket.on('log-line', (line) => {
  const out = document.getElementById('log-output');
  if (!out) return;
  out.textContent += line + '\n';
  out.scrollTop = out.scrollHeight;
});

// ── PHP Info ─────────────────────────────────────────────────────────────────

async function loadPhpInfo() {
  const tab = document.getElementById('tab-info');
  const info = await fetch('/api/info/php').then((r) => r.json());
  tab.innerHTML = `
    <p style="font-size:1.1rem;font-weight:600;margin-bottom:1rem;color:#c4c9ff">PHP ${info.version}</p>
    <table>
      <thead><tr><th>Extension</th></tr></thead>
      <tbody>${(info.extensions || []).map((e) => `<tr><td>${e}</td></tr>`).join('')}</tbody>
    </table>`;
}

// ── Ports ─────────────────────────────────────────────────────────────────────

async function loadPorts() {
  const tab = document.getElementById('tab-ports');
  const ports = await fetch('/api/info/ports').then((r) => r.json());
  tab.innerHTML = `
    <table>
      <thead><tr><th>Service</th><th>Ports</th></tr></thead>
      <tbody>${ports.map((p) => `<tr><td>${p.service}</td><td>${p.ports.join(', ') || '—'}</td></tr>`).join('')}</tbody>
    </table>`;
}

// Boot
loadServices();
```

- [ ] **Step 4: Run all tests**

```bash
cd dashboard && npm test
```

Expected: all tests pass (frontend is static, no new tests)

- [ ] **Step 5: Commit**

```bash
git add dashboard/src/public/
git commit -m "feat: frontend — all six views"
```

---

### Task 9: Setup Script

**Files:**
- Create: `scripts/setup.ps1`

**Interfaces:**
- Produces: one-time PowerShell script that installs mkcert, generates `ssl/local.pem` + `ssl/local-key.pem`, patches the hosts file, and runs `docker compose up -d --build`

- [ ] **Step 1: Create scripts/setup.ps1**

```powershell
#Requires -RunAsAdministrator

Write-Host "=== Laragon Docker Setup ===" -ForegroundColor Cyan

# 1. Verify Docker is running
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error "Docker not found. Install Docker Desktop and try again."
    exit 1
}
docker info > $null 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Error "Docker Desktop is not running. Start it and try again."
    exit 1
}

# 2. Install mkcert if missing
if (-not (Get-Command mkcert -ErrorAction SilentlyContinue)) {
    Write-Host "Installing mkcert via winget..." -ForegroundColor Yellow
    winget install FiloSottile.mkcert --silent
    $env:PATH = [System.Environment]::GetEnvironmentVariable("PATH", "Machine") + ";" +
                [System.Environment]::GetEnvironmentVariable("PATH", "User")
}

# 3. Install local CA
Write-Host "Installing local CA in Windows trust store..." -ForegroundColor Yellow
mkcert -install

# 4. Generate wildcard cert
$sslDir = Join-Path $PSScriptRoot "..\ssl"
Push-Location $sslDir
Write-Host "Generating *.test + localhost certificate..." -ForegroundColor Yellow
mkcert "*.test" "localhost"
# mkcert names output _wildcard.test+1.pem — rename to local.pem
Get-ChildItem -Filter "_wildcard*" | ForEach-Object {
    $dest = if ($_.Name -like "*-key*") { "local-key.pem" } else { "local.pem" }
    Rename-Item $_.FullName $dest -Force
}
Pop-Location

# 5. Add *.test entry to hosts file (idempotent)
$hostsPath = "C:\Windows\System32\drivers\etc\hosts"
$entry = "127.0.0.1 *.test"
$current = Get-Content $hostsPath -Raw
if ($current -notlike "*$entry*") {
    Write-Host "Adding *.test to hosts file..." -ForegroundColor Yellow
    Add-Content $hostsPath "`n$entry"
} else {
    Write-Host "*.test already in hosts file." -ForegroundColor Green
}

# 6. Create .env if missing
$root = Join-Path $PSScriptRoot ".."
$envFile = Join-Path $root ".env"
$envExample = Join-Path $root ".env.example"
if (-not (Test-Path $envFile)) {
    Copy-Item $envExample $envFile
    Write-Host ".env created from .env.example" -ForegroundColor Green
}

# 7. Start all services
Write-Host "Building and starting Docker services (first run takes a few minutes)..." -ForegroundColor Yellow
Push-Location $root
docker compose up -d --build
Pop-Location

Write-Host ""
Write-Host "=== Setup complete! ===" -ForegroundColor Green
Write-Host "Dashboard  : http://localhost:9000"  -ForegroundColor Cyan
Write-Host "PHPMyAdmin : http://localhost:8080"  -ForegroundColor Cyan
Write-Host "MailPit    : http://localhost:8025"  -ForegroundColor Cyan
Write-Host ""
Write-Host "Add a folder to www/ and it appears at https://[name].test" -ForegroundColor White
```

- [ ] **Step 2: Verify the script is syntactically valid**

```powershell
Get-Command -Name "scripts/setup.ps1" -ErrorAction SilentlyContinue
# Or simply open it in VS Code and check for red squiggles
```

- [ ] **Step 3: Commit**

```bash
git add scripts/
git commit -m "feat: setup.ps1 for mkcert and first-run bootstrap"
```

---

### Task 10: End-to-End Smoke Test

This task verifies the full stack works together. Run after `setup.ps1` completes.

- [ ] **Step 1: Confirm all containers are running**

```bash
docker compose ps
```

Expected: 7 services all showing `running`

- [ ] **Step 2: Dashboard health check**

```bash
curl http://localhost:9000/health
```

Expected: `{"status":"ok"}`

- [ ] **Step 3: Create a test project and verify virtual host**

```powershell
New-Item -ItemType Directory www\testsite
Set-Content www\testsite\index.php "<?php echo 'hello from testsite';"
```

Wait 2 seconds, then open `https://testsite.test` in a browser.
Expected: green padlock, page shows `hello from testsite`.

- [ ] **Step 4: Verify mail capture**

```powershell
# In www/testsite/index.php, change to:
# <?php mail('test@example.com', 'Test', 'Hello'); echo 'mail sent';
```

Open `https://testsite.test` — should show `mail sent`.
Open `http://localhost:8025` — MailPit should show the email.

- [ ] **Step 5: Verify database quick-create**

Open `http://localhost:9000` → Databases tab → create `smoke_test` in MySQL.
Then open PHPMyAdmin at `http://localhost:8080` — `smoke_test` database should appear.

- [ ] **Step 6: Run full test suite one final time**

```bash
cd dashboard && npm test
```

Expected: all tests pass

- [ ] **Step 7: Final commit**

```bash
git add .
git commit -m "chore: end-to-end smoke test verified"
```
