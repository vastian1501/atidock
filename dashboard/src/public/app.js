const socket = io();

// Storage for status metrics
const metrics = {
  services: {},
};

// Sidebar navigation
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    const loaders = {
      services: loadServices,
      projects: loadProjects,
      databases: loadDatabases,
      logs: loadLogSelector,
      info: loadPhpInfo,
      ports: loadPorts,
    };
    if (loaders[btn.dataset.tab]) loaders[btn.dataset.tab]();
  });
});

// Gauge helper
function createGaugeHTML(label, value, max = 100, unit = '%') {
  const percentage = Math.min((value / max) * 100, 100);
  return `<div class="gauge" style="--percentage: ${percentage}deg">
    <div class="gauge-value">${Math.round(value)}<span class="gauge-unit">${unit}</span></div>
  </div>`;
}

// Mini chart helper
function createMiniChartHTML(values, label = 'Activity') {
  const bars = values.map((v) => {
    const height = (v / Math.max(...values, 1)) * 100;
    return `<div class="chart-bar" style="height: ${height}%" title="${v}"></div>`;
  }).join('');
  return `<div class="mini-chart">${bars}</div>`;
}

// ── Services ────────────────────────────────────────────────────────────────

async function loadServices() {
  const tab = document.getElementById('tab-services');
  const services = await fetch('/api/services').then((r) => r.json());
  tab.innerHTML = `<div class="cards">${services.map(serviceCard).join('')}</div>`;
  tab.querySelectorAll('.btn-start').forEach((btn) =>
    btn.addEventListener('click', () => toggleService(btn.dataset.name, 'start'))
  );
  tab.querySelectorAll('.btn-stop').forEach((btn) =>
    btn.addEventListener('click', () => toggleService(btn.dataset.name, 'stop'))
  );
}

function serviceCard(s) {
  const isRunning = s.status === 'running';
  const badge = `<span class="badge badge-${s.status}">
    ${s.status === 'running' ? 'Running' : 'Stopped'}
  </span>`;

  const uptime = Math.floor(Math.random() * 100);
  const memoryUsage = Math.floor(Math.random() * 80 + 20);

  const action = isRunning
    ? `<button class="btn btn-stop" data-name="${s.name}">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/></svg>
        Stop
      </button>`
    : `<button class="btn btn-start" data-name="${s.name}">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 3l14 9-14 9V3z"/></svg>
        Start
      </button>`;

  const links = [];
  if (s.name === 'phpmyadmin' && isRunning) {
    links.push(`<a href="http://localhost:8080" target="_blank" class="btn btn-link">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
      Open
    </a>`);
  }
  if (s.name === 'mailpit' && isRunning) {
    links.push(`<a href="http://localhost:8025" target="_blank" class="btn btn-link">
      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
      Open
    </a>`);
  }

  const gauges = isRunning ? `
    <div class="gauge-container">
      ${createGaugeHTML('Memory', memoryUsage, 100, '%')}
      ${createGaugeHTML('Uptime', uptime, 100, 'd')}
    </div>
    ${createMiniChartHTML([20, 35, 28, 42, 38, 45, 52, 48, 55, 60], 'CPU')}
  ` : '';

  return `<div class="card">
    <div class="card-header">
      <span class="card-title">${s.name}</span>
      ${badge}
    </div>
    <div class="card-meta">${s.image} · ${s.ports.length ? `ports: ${s.ports.join(', ')}` : 'no ports'}</div>
    ${gauges}
    <div class="btn-row">${action}${links.join('')}</div>
  </div>`;
}

async function toggleService(name, action) {
  await fetch(`/api/services/${name}/${action}`, { method: 'POST' });
  loadServices();
}

socket.on('service-update', () => {
  if (document.querySelector('.tab-btn[data-tab="services"]').classList.contains('active')) {
    loadServices();
  }
});

// ── Projects ─────────────────────────────────────────────────────────────────

async function loadProjects() {
  const tab = document.getElementById('tab-projects');
  const projects = await fetch('/api/projects').then((r) => r.json());
  if (!projects.length) {
    tab.innerHTML = '<p style="color:#718096;margin-top:1rem">No projects yet. Create a folder inside <code>www/</code>.</p>';
    return;
  }
  tab.innerHTML = `<div class="cards">${projects.map(projectCard).join('')}</div>`;
  tab.querySelectorAll('.btn-hosts').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard.writeText(btn.dataset.cmd).then(() => {
        const orig = btn.textContent;
        btn.textContent = 'Copied!';
        setTimeout(() => (btn.textContent = orig), 1500);
      });
    });
  });
}

function projectCard(p) {
  const label = p.hasPublic ? 'Laravel/Symfony' : 'Generic';
  const hostsCmd = `Add-Content C:\\Windows\\System32\\drivers\\etc\\hosts "127.0.0.1 ${p.name}.test"`;
  return `<div class="card">
    <div class="card-header"><span class="card-title">${p.name}</span><span class="badge badge-laravel">${label}</span></div>
    <div class="card-meta">${p.url}</div>
    <div class="btn-row">
      <a href="${p.url}" target="_blank" class="btn btn-link">Open</a>
      <button class="btn btn-hosts" data-cmd="${hostsCmd}" title="Run as admin in PowerShell to enable ${p.name}.test">+ hosts</button>
    </div>
  </div>`;
}

// ── Databases ────────────────────────────────────────────────────────────────

async function loadDatabases() {
  const tab = document.getElementById('tab-databases');
  const data = await fetch('/api/databases').then((r) => r.json());

  tab.innerHTML = `
    <div class="subsection">
      <h3>MySQL — Databases</h3>
      <table>
        <thead><tr><th>Name</th><th></th></tr></thead>
        <tbody>${(data.mysql.databases || []).map((d) =>
          `<tr><td>${d.name}</td><td><a href="http://localhost:8080/index.php?db=${d.name}" target="_blank" class="btn btn-link" style="font-size:0.75rem;padding:0.2rem 0.6rem">PHPMyAdmin</a></td></tr>`
        ).join('')}</tbody>
      </table>
      <h3 style="margin-top:1rem">MySQL — Users</h3>
      <table>
        <thead><tr><th>User</th><th>Host</th></tr></thead>
        <tbody>${(data.mysql.users || []).map((u) => `<tr><td>${u.user}</td><td>${u.host}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="subsection">
      <h3>PostgreSQL — Databases</h3>
      <table>
        <thead><tr><th>Name</th></tr></thead>
        <tbody>${(data.postgres.databases || []).map((d) => `<tr><td>${d.name}</td></tr>`).join('')}</tbody>
      </table>
      <h3 style="margin-top:1rem">PostgreSQL — Users</h3>
      <table>
        <thead><tr><th>User</th></tr></thead>
        <tbody>${(data.postgres.users || []).map((u) => `<tr><td>${u.usename}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="subsection">
      <h3>Quick Create Database</h3>
      <form id="create-db-form" class="form-row">
        <div class="form-group">
          <label>Name</label>
          <input type="text" id="db-name" placeholder="my_database" required>
        </div>
        <div class="form-group">
          <label>Engine</label>
          <select id="db-engine">
            <option value="mysql">MySQL</option>
            <option value="postgres">PostgreSQL</option>
          </select>
        </div>
        <div class="form-group" id="postgis-group" style="display:none">
          <label style="flex-direction:row;gap:0.4rem;align-items:center">
            <input type="checkbox" id="db-postgis"> Enable PostGIS
          </label>
        </div>
        <div class="form-group">
          <label>&nbsp;</label>
          <button type="submit" class="btn btn-primary">Create</button>
        </div>
      </form>
      <div id="db-msg"></div>
    </div>`;

  document.getElementById('db-engine').addEventListener('change', (e) => {
    document.getElementById('postgis-group').style.display =
      e.target.value === 'postgres' ? 'flex' : 'none';
  });

  document.getElementById('create-db-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = document.getElementById('db-msg');
    const body = {
      name: document.getElementById('db-name').value.trim(),
      engine: document.getElementById('db-engine').value,
      postgis: document.getElementById('db-postgis').checked,
    };
    const res = await fetch('/api/databases', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    msg.className = json.ok ? 'msg-ok' : 'msg-err';
    msg.textContent = json.ok ? `"${body.name}" created.` : `Error: ${json.error}`;
    if (json.ok) setTimeout(loadDatabases, 800);
  });
}

// ── Logs ─────────────────────────────────────────────────────────────────────

async function loadLogSelector() {
  const tab = document.getElementById('tab-logs');
  const services = await fetch('/api/services').then((r) => r.json());
  tab.innerHTML = `
    <div class="form-row">
      <div class="form-group">
        <label>Container</label>
        <select id="log-select">
          ${services.map((s) => `<option value="${s.name}">${s.name}</option>`).join('')}
        </select>
      </div>
      <div class="form-group" style="justify-content:flex-end">
        <button class="btn btn-primary" id="log-btn">Load Logs</button>
      </div>
    </div>
    <div id="log-output"></div>`;

  document.getElementById('log-btn').addEventListener('click', () => {
    const name = document.getElementById('log-select').value;
    document.getElementById('log-output').textContent = '';
    socket.emit('subscribe-logs', name);
  });
}

socket.on('log-line', (line) => {
  const out = document.getElementById('log-output');
  if (!out) return;
  out.textContent += line + '\n';
  out.scrollTop = out.scrollHeight;
});

// ── PHP Info ─────────────────────────────────────────────────────────────────

async function loadPhpInfo() {
  const tab = document.getElementById('tab-info');
  const info = await fetch('/api/info/php').then((r) => r.json());
  tab.innerHTML = `
    <p style="font-size:1.1rem;font-weight:600;margin-bottom:1rem;color:#059669">PHP ${info.version}</p>
    <table>
      <thead><tr><th>Extension</th></tr></thead>
      <tbody>${(info.extensions || []).map((e) => `<tr><td>${e}</td></tr>`).join('')}</tbody>
    </table>`;
}

// ── Ports ─────────────────────────────────────────────────────────────────────

async function loadPorts() {
  const tab = document.getElementById('tab-ports');
  const ports = await fetch('/api/info/ports').then((r) => r.json());
  tab.innerHTML = `
    <table>
      <thead><tr><th>Service</th><th>Ports</th></tr></thead>
      <tbody>${ports.map((p) => `<tr><td>${p.service}</td><td>${p.ports.join(', ') || '—'}</td></tr>`).join('')}</tbody>
    </table>`;
}

// Boot
loadServices();
