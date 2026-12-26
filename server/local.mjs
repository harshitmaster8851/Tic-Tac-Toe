import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import worker from '../dist/server/index.js';
import { openDatabase } from './db.mjs';

const dir = process.env.DATA_DIR || './data';
mkdirSync(dir, {recursive:true});
const DB = openDatabase(join(dir, 'matches.sqlite'));
const port = Number(process.env.PORT || 8080);
const app = createServer(async (req, res) => {
  try {
    const input = { method: req.method, headers: req.headers };
    if (req.method === 'POST') {
      input.body = Readable.toWeb(req);
      input.duplex = 'half';
    }
    const url = 'http://' + req.headers.host + req.url;
    const response = await worker.fetch(new Request(url,input), {DB});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(400).end('Invalid request');
  }
});
app.listen(port, '0.0.0.0', () => console.log('Game running on port ' + app.address().port));
for(const signal of ['SIGINT','SIGTERM']) process.on(signal, () => {
  app.close(() => { DB.close(); process.exit(0); });
});
