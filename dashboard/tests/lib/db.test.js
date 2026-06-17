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
