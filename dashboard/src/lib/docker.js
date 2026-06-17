const Dockerode = require('dockerode');

const PROJECT = process.env.COMPOSE_PROJECT_NAME || 'atidock';

function getClient() {
  return new Dockerode({
    socketPath: process.platform === 'win32' ? '//./pipe/docker_engine' : '/var/run/docker.sock',
  });
}

function serviceName(containerName) {
  return containerName
    .replace(/^\//, '')
    .replace(`${PROJECT}-`, '')
    .replace(/-\d+$/, '');
}

async function findContainer(service) {
  const docker = getClient();
  const all = await docker.listContainers({ all: true });
  return all.find((c) => c.Names.some((n) => n.includes(`${PROJECT}-${service}-`)));
}

async function listServices() {
  const docker = getClient();
  const all = await docker.listContainers({ all: true });
  const project = all.filter((c) => c.Names.some((n) => n.startsWith(`/${PROJECT}-`)));
  return Promise.all(
    project.map(async (c) => {
      const container = docker.getContainer(c.Id);
      const info = await container.inspect();
      const ports = Object.entries(info.NetworkSettings.Ports || {})
        .flatMap(([, bindings]) => (bindings || []).map((b) => b.HostPort))
        .filter(Boolean);

      let memUsage = null;
      let memLimit = null;
      let startedAt = null;

      if (info.State.Status === 'running') {
        startedAt = info.State.StartedAt;
        try {
          const stats = await container.stats({ stream: false });
          memUsage = stats.memory_stats.usage ?? null;
          memLimit = stats.memory_stats.limit ?? null;
        } catch {
          // stats not available
        }
      }

      return {
        name: serviceName(info.Name),
        status: info.State.Status,
        image: info.Config.Image,
        ports,
        startedAt,
        memUsage,
        memLimit,
      };
    })
  );
}

async function startService(service) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const docker = getClient();
  await docker.getContainer(c.Id).start();
}

async function stopService(service) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const docker = getClient();
  await docker.getContainer(c.Id).stop();
}

async function getContainerLogs(service, lines = 200) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const docker = getClient();
  const buf = await docker.getContainer(c.Id).logs({
    stdout: true,
    stderr: true,
    tail: lines,
  });
  return buf.toString('utf8').replace(/[\x00-\x08\x0b-\x1f]/g, '');
}

async function execInContainer(service, cmd) {
  const c = await findContainer(service);
  if (!c) throw new Error(`Service ${service} not found`);
  const docker = getClient();
  const container = docker.getContainer(c.Id);
  const exec = await container.exec({ Cmd: cmd, AttachStdout: true, AttachStderr: true });
  const stream = await exec.start({ hijack: true, stdin: false });
  return new Promise((resolve) => {
    let stdout = '';
    docker.modem.demuxStream(
      stream,
      { write: (chunk) => (stdout += chunk.toString()) },
      process.stderr
    );
    stream.on('end', () => resolve(stdout));
  });
}

module.exports = { listServices, startService, stopService, getContainerLogs, execInContainer };
