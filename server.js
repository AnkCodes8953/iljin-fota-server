/*
 * ILJIN FOTA file server (Render.com or any Node host).
 *
 * Serves the FOTA files exactly as they are, like any normal FOTA download:
 *   GET /lcd.par   -> Display (LCD) FOTA file
 *   GET /gti.par   -> GTI FOTA file
 *   GET /          -> page with both download links
 *   GET /health    -> "ok" (Render health check)
 *
 * No processing of the files here: the datalogger does the decoding, CRC
 * and checks itself. To change a file, replace it in files/ and redeploy.
 * Render sets PORT; locally it is 8080.
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = parseInt(process.env.PORT || '8080', 10);
const FILES_DIR = path.join(__dirname, 'files');
const FILES = ['lcd.par', 'gti.par'];

const PAGE = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>ILJIN FOTA files</title>
<style>body{font:15px Segoe UI,sans-serif;margin:40px}li{margin:8px 0}</style></head>
<body><h2>ILJIN inverter FOTA files</h2><ul>
${FILES.map((n) => `<li><a href="/${n}" download>${n}</a></li>`).join('\n')}
</ul></body></html>`;

const server = http.createServer((req, res) => {
  const name = new URL(req.url, 'http://x').pathname.replace(/^\/+/, '');
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' });
    return res.end();
  }

  if (FILES.includes(name)) {
    const file = path.join(FILES_DIR, name);
    fs.stat(file, (err, st) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        return res.end('not found');
      }
      console.log(`${new Date().toISOString()} ${req.method} /${name} (${st.size} B) -> ${ip}`);
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Content-Length': st.size,
        'Content-Disposition': `attachment; filename="${name}"`,
      });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(file).pipe(res);
      return undefined;
    });
    return undefined;
  }

  if (name === 'health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  if (name === '') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(PAGE);
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  return res.end('not found');
});

server.listen(PORT, '0.0.0.0', () => console.log(`ILJIN FOTA file server on port ${PORT}`));
