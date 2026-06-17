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
