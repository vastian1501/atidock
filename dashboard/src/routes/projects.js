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
