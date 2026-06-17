const { generateVhostConfig } = require('../../src/lib/nginx');

test('contains server_name and ssl listen when hasPublic=true', () => {
  const cfg = generateVhostConfig('myapp', true);
  expect(cfg).toContain('server_name myapp.test');
  expect(cfg).toContain('listen 443 ssl');
  expect(cfg).toContain('ssl_certificate /etc/ssl/local/local.pem');
  expect(cfg).toContain('ssl_certificate_key /etc/ssl/local/local.key');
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
