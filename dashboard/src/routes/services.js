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
