const mysql = require('mysql2/promise');
const { Client } = require('pg');

const MYSQL_SYSTEM_DBS = ['information_schema', 'performance_schema', 'mysql', 'sys'];

function mysqlConn() {
  return mysql.createConnection({
    host: process.env.MYSQL_HOST || 'mysql',
    port: parseInt(process.env.MYSQL_PORT || '3306'),
    user: 'root',
    password: process.env.MYSQL_ROOT_PASSWORD || 'root',
  });
}

let _pgClient = null;

function getPgClient(database) {
  if (!_pgClient || database) {
    _pgClient = new Client({
      host: process.env.POSTGRES_HOST || 'postgres',
      port: parseInt(process.env.POSTGRES_PORT || '5432'),
      user: process.env.POSTGRES_USER || 'dev',
      password: process.env.POSTGRES_PASSWORD || 'dev',
      database: database || 'postgres',
    });
    _pgClient._connected = false;
  }
  return _pgClient;
}

async function withPgClient(fn, database) {
  const client = database ? new Client({
    host: process.env.POSTGRES_HOST || 'postgres',
    port: parseInt(process.env.POSTGRES_PORT || '5432'),
    user: process.env.POSTGRES_USER || 'dev',
    password: process.env.POSTGRES_PASSWORD || 'dev',
    database,
  }) : getPgClient();

  if (!client._connected) {
    await client.connect();
    client._connected = true;
  }
  try {
    return await fn(client);
  } finally {
    if (database) {
      await client.end();
    }
  }
}

async function listMysqlDatabases() {
  const conn = await mysqlConn();
  const [rows] = await conn.execute('SHOW DATABASES');
  await conn.end();
  return rows
    .filter((r) => !MYSQL_SYSTEM_DBS.includes(r.Database))
    .map((r) => ({ name: r.Database }));
}

async function listMysqlUsers() {
  const conn = await mysqlConn();
  const [rows] = await conn.execute("SELECT user, host FROM mysql.user WHERE user != ''");
  await conn.end();
  return rows;
}

async function listPostgresDatabases() {
  return withPgClient(async (client) => {
    const { rows } = await client.query(
      "SELECT datname FROM pg_database WHERE datistemplate = false AND datname NOT IN ('postgres')"
    );
    return rows.map((r) => ({ name: r.datname }));
  });
}

async function listPostgresUsers() {
  return withPgClient(async (client) => {
    const { rows } = await client.query('SELECT usename FROM pg_user');
    return rows;
  });
}

async function createMysqlDatabase(name) {
  const conn = await mysqlConn();
  await conn.execute(
    `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
}

async function createPostgresDatabase(name, enablePostgis = false) {
  const client = new Client({
    host: process.env.POSTGRES_HOST || 'postgres',
    port: parseInt(process.env.POSTGRES_PORT || '5432'),
    user: process.env.POSTGRES_USER || 'dev',
    password: process.env.POSTGRES_PASSWORD || 'dev',
    database: 'postgres',
  });
  await client.connect();
  await client.query(`CREATE DATABASE "${name}"`);
  await client.end();

  if (enablePostgis) {
    const dbClient = new Client({
      host: process.env.POSTGRES_HOST || 'postgres',
      port: parseInt(process.env.POSTGRES_PORT || '5432'),
      user: process.env.POSTGRES_USER || 'dev',
      password: process.env.POSTGRES_PASSWORD || 'dev',
      database: name,
    });
    await dbClient.connect();
    await dbClient.query('CREATE EXTENSION IF NOT EXISTS postgis');
    await dbClient.end();
  }
}

module.exports = {
  listMysqlDatabases,
  listMysqlUsers,
  listPostgresDatabases,
  listPostgresUsers,
  createMysqlDatabase,
  createPostgresDatabase,
};
