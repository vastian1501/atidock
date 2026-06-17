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
