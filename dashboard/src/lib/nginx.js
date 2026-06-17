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
    ssl_certificate /etc/ssl/local/local.pem;
    ssl_certificate_key /etc/ssl/local/local-key.pem;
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

module.exports = { generateVhostConfig, createVhost, removeVhost, reloadNginx };
