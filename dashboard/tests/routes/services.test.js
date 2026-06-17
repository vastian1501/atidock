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
