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
