const chokidar = require('chokidar');
const path = require('path');

function startWatcher(wwwPath, onCreate, onRemove) {
  const watcher = chokidar.watch(wwwPath, {
    depth: 0,
    ignoreInitial: false,
    ignored: /(^|[/\\])\../,
  });

  watcher
    .on('addDir', (dirPath) => {
      if (dirPath === wwwPath) return;
      onCreate(path.basename(dirPath));
    })
    .on('unlinkDir', (dirPath) => {
      onRemove(path.basename(dirPath));
    });

  return watcher;
}

module.exports = { startWatcher };
