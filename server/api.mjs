import { digest, identify, issue, randomHex } from './identity.mjs';
import { outcome, turn } from './round.mjs';

export const PAGES = 'https://harshitmaster8851.github.io';
const IDLE = 30 * 60 * 1000;
const TOKEN_PATTERN = /^[0-9a-f]{48}$/;
const NAME_PATTERN = /^[a-zA-Z0-9_]{3,18}$/;
const matchQuery = `SELECT m.*, x.name AS x_name, o.name AS o_name
  FROM matches m JOIN players x ON x.id=m.x_id LEFT JOIN players o ON o.id=m.o_id`;
const standings = `WITH sides AS (
  SELECT x_id AS player, result, 'X' AS side FROM matches
    WHERE ranked=1 AND result IN ('X','O','D')
  UNION ALL
  SELECT o_id, result, 'O' FROM matches
    WHERE ranked=1 AND result IN ('X','O','D')
)
SELECT p.name, COUNT(*) AS played, SUM(s.result=s.side) AS wins,
  SUM(s.result='D') AS draws, SUM(s.result<>s.side AND s.result<>'D') AS losses,
  SUM(CASE WHEN s.result=s.side THEN 3 WHEN s.result='D' THEN 1 ELSE 0 END) AS points
  FROM sides s JOIN players p ON p.id=s.player
  GROUP BY p.id, p.name ORDER BY points DESC, wins DESC, played ASC, p.name ASC LIMIT 50`;

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function expect(ok, status, message) {
  if (!ok) throw new RequestError(status, message);
}
function view(row, id) {
  return {
    code: row.code, side: id === row.x_id ? 'X' : 'O',
    x: row.x_name ?? 'Guest X', o: row.o_id ? (row.o_name ?? 'Guest O') : null,
    ranked: !!row.ranked, moves: row.moves, result: row.result,
    resigned: !!row.resigned, updated: row.updated, version: row.version
  };
}

async function route(request, db) {
  const path = new URL(request.url).pathname;
  const post = request.method === 'POST';
  expect(post || request.method === 'GET', 405, 'Method not supported.');
  const now = Date.now();
  const query = (sql, ...args) => db.prepare(sql).bind(...args);
  if (!post && path === '/api/health') {
    await query('SELECT 1 FROM matches LIMIT 1').first();
    return { ok: true, service: 'tic-tac-toe' };
  }
  if (!post && path === '/api/leaderboard') {
    return { players: (await query(standings).all()).results };
  }

  let body = {};
  if (post) {
    expect(/^application\/json\b/i.test(request.headers.get('content-type') || ''), 415, 'Expected JSON.');
    expect(Number(request.headers.get('content-length') || 0) <= 2048, 413, 'Payload too large.');
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let size = 0, text = '';
    if (reader) for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      expect(size <= 2048, 413, 'Payload too large.');
      text += decoder.decode(value, {stream:true});
    }
    try { body = JSON.parse(text + decoder.decode()); } catch { throw new RequestError(400, 'Invalid JSON.'); }
    expect(body && typeof body === 'object' && !Array.isArray(body), 400, 'Invalid input.');
  }

  if (post && (path === '/api/guest' || path === '/api/register')) {
    const guest = path === '/api/guest';
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    expect(guest || (NAME_PATTERN.test(name) && !/^guest/i.test(name)), 400,
      'Use 3–18 letters, numbers or underscores. Guest names are reserved.');
    const key = guest ? null : randomHex(24);
    const user = { id: crypto.randomUUID(), name: guest ? null : name };
    const insert = await query(`INSERT INTO players(id,name,key_hash,created)
      VALUES(?,?,?,?) ON CONFLICT(name) DO NOTHING`, user.id, user.name, key ? await digest(key) : null, now).run();
    expect(insert.meta.changes === 1, 409, 'That name is taken. Try another one.');
    const credentials = await issue(db, user);
    return key ? { ...credentials, key } : credentials;
  }
  if (post && path === '/api/login') {
    const key = typeof body.key === 'string' ? body.key.trim().replace(/[\s-]/g,'').toLowerCase() : '';
    expect(TOKEN_PATTERN.test(key), 401, 'Check your player key.');
    const user = await query('SELECT id, name FROM players WHERE key_hash=?', await digest(key)).first();
    expect(user, 401, 'Check your player key.');
    return issue(db, user);
  }

  const user = await identify(db, request);
  expect(user, 401, 'Session expired. Please sign in again.');
  if (!post && path === '/api/me') return { name: user.name, expires: user.expires };
  if (post && path === '/api/logout') {
    await query('DELETE FROM sessions WHERE digest=?', user.digest).run();
    return { signedOut: true };
  }
  if (!post && path === '/api/history') {
    const rows = (await query(matchQuery + `
      WHERE (m.x_id=? OR m.o_id=?) AND m.result IN ('X','O','D')
      ORDER BY m.updated DESC LIMIT 50`, user.id, user.id).all()).results;
    return { matches: rows.map(row => view(row, user.id)) };
  }
  const loadMatch = code => query(matchQuery + ' WHERE m.code=?', code).first();
  if (post && path === '/api/rooms') {
    const code = randomHex(5).toUpperCase();
    const created = await query(`INSERT INTO matches(code,x_id,updated) VALUES(?,?,?)
       ON CONFLICT(code) DO NOTHING`, code, user.id, now).run();
    expect(created.meta.changes, 409, 'Please create a new room.');
    return view(await loadMatch(code), user.id);
  }

  const routeMatch = /^\/api\/rooms\/([A-F0-9]{10})(?:\/(join|move|leave))?$/.exec(path);
  expect(routeMatch, 404, 'Room or endpoint not found.');
  const [, code, action] = routeMatch;
  expect(post === !!action, 405, 'Method not supported.');
  const row = await loadMatch(code);
  expect(row, 404, 'Room not found. Check the code.');
  expect(row.result || row.updated >= now - IDLE, 410, 'That room expired. Start a new one.');
  const isX = user.id === row.x_id;
  const participant = isX || user.id === row.o_id;
  if (action === 'join' && !participant) {
    expect(!row.o_id && !row.result, 409, 'That room is full or closed.');
    const joined = await query(`UPDATE matches SET o_id=?, ranked=?, version=version+1, updated=?
      WHERE code=? AND o_id IS NULL AND result IS NULL AND version=?`,
      user.id, Number(!!user.name && !!row.x_name), now, code, row.version).run();
    expect(joined.meta.changes, 409, 'That room is full or closed.');
  } else {
    expect(participant, 403, 'Only players in this room can see it.');
    if (!action || action === 'join') return view(row, user.id);
    expect(!row.result, 409, 'This match has ended.');
    const side = isX ? 'X' : 'O';
    let moves = row.moves, result = null, resigned = 0;
    if (action === 'move') {
      expect(row.o_id, 409, 'Waiting for a second player.');
      expect(body.version === row.version, 409, 'The board changed. Try again.');
      expect(turn(moves) === side, 409, 'Wait for your turn.');
      expect(Number.isInteger(body.cell) && body.cell >= 0 && body.cell < 9, 400, 'Invalid square.');
      expect(!moves.includes(String(body.cell)), 409, 'That square is taken.');
      moves += String(body.cell);
      result = outcome(moves);
    } else {
      resigned = 1;
      result = moves.length >= 2 ? (isX ? 'O' : 'X') : 'cancelled';
    }
    // Results live on the match row. A concurrent request cannot score it twice.
    const saved = await query(`UPDATE matches SET moves=?,result=?,resigned=?,updated=?,version=version+1
      WHERE code=? AND version=? AND result IS NULL`,
      moves, result, resigned, now, code, row.version).run();
    expect(saved.meta.changes, 409, 'The match changed. Refresh the board.');
  }
  return view(await loadMatch(code), user.id);
}

export async function api(request, db) {
  const origin = request.headers.get('Origin');
  const caller = new URL(request.url);
  const headers = new Headers({ 'Cache-Control': 'no-store', 'Vary': 'Origin',
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' });
  if (origin && origin !== caller.origin && origin !== PAGES && origin !== 'https://harshit-tic-tac-toe.nearbutton2048.chatgpt.site') {
    return Response.json({error: 'Origin not allowed.'}, {status:403, headers});
  }
  if (origin) headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers','Content-Type, X-Play-Session');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Access-Control-Max-Age', '600');
  if (request.method === 'OPTIONS') return new Response(null, {status:204, headers});
  try {
    return Response.json(await route(request, db), {headers});
  } catch (e) {
    if (e instanceof RequestError) return Response.json({error:e.message}, {status:e.status, headers});
    console.error('Database or server failure', e.name);
    return Response.json({error:'Could not reach the match database. Please retry.'}, {status:500, headers});
  }
}
