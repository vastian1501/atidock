const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.set('io', io);

const servicesRouter = require('./routes/services');
app.use('/api/services', servicesRouter);

const databasesRouter = require('./routes/databases');
app.use('/api/databases', databasesRouter);

const projectsRouter = require('./routes/projects');
const infoRouter = require('./routes/info');
app.use('/api/projects', projectsRouter);
app.use('/api/info', infoRouter);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

function startServer(port) {
  return new Promise((resolve) => server.listen(port, () => resolve(server)));
}

module.exports = { app, server, io, startServer };

if (require.main === module) {
  const { createVhost, removeVhost } = require('./lib/nginx');
  const { startWatcher } = require('./lib/watcher');

  const wwwPath = process.env.WWW_PATH || '/var/www';
  startWatcher(
    wwwPath,
    (name) => createVhost(name).catch(console.error),
    (name) => removeVhost(name).catch(console.error)
  );

  io.on('connection', (socket) => {
    socket.on('subscribe-logs', async (serviceName) => {
      try {
        const { getContainerLogs } = require('./lib/docker');
        const logs = await getContainerLogs(serviceName, 200);
        logs.split('\n').forEach((line) => socket.emit('log-line', line));
      } catch (e) {
        socket.emit('log-line', `Error: ${e.message}`);
      }
    });
  });

  const port = process.env.DASHBOARD_PORT || 9000;
  startServer(port).then(() =>
    console.log(`Dashboard running on http://localhost:${port}`)
  );
}
