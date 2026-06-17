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
