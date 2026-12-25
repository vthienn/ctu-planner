import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist-pages');
const port = Number(process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function getCurrentBuildId() {
  try {
    const marker = path.join(distDir, '_headers');
    return String(Math.round(fs.statSync(marker).mtimeMs));
  } catch {
    return '0';
  }
}

const LIVE_RELOAD_SNIPPET = `<script>(function(){var id=null;setInterval(function(){fetch('/__live_build_id',{cache:'no-store'}).then(function(r){return r.text()}).then(function(next){if(id&&next&&next!=='0'&&next!==id){location.reload()}if(next&&next!=='0')id=next}).catch(function(){})},1500)})();</script>`;

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);

  if (urlPath === '/__live_build_id') {
    res.writeHead(200, {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    });
    res.end(getCurrentBuildId());
    return;
  }

  let candidate = path.join(distDir, urlPath);

  if (!candidate.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
    candidate = path.join(candidate, 'index.html');
  } else if (!fs.existsSync(candidate) && fs.existsSync(`${candidate}.html`)) {
    candidate = `${candidate}.html`;
  } else if (!fs.existsSync(candidate) && urlPath.startsWith('/app/')) {
    candidate = path.join(distDir, 'app', 'index.html');
  }

  if (!fs.existsSync(candidate) || !fs.statSync(candidate).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
    return;
  }

  const ext = path.extname(candidate).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
  });

  if (ext === '.html') {
    const html = fs.readFileSync(candidate, 'utf8');
    const injected = html.includes('</body>')
      ? html.replace('</body>', `${LIVE_RELOAD_SNIPPET}</body>`)
      : `${html}${LIVE_RELOAD_SNIPPET}`;
    res.end(injected, 'utf8');
    return;
  }

  fs.createReadStream(candidate).pipe(res);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`CTU Planner unified preview (with auto-reload) running at http://localhost:${port}/`);
});
