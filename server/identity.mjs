// The login key is a random credential, not a low-entropy, user-chosen password.
export function randomHex(length) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export async function digest(value) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}

export async function issue(db, user) {
  const token = randomHex(32);
  const expires = Date.now() + 24 * 3600 * 1000;
  await db.prepare('INSERT INTO sessions(digest, player_id, expires) VALUES(?,?,?)')
    .bind(await digest(token), user.id, expires).run();
  return { token, name: user.name, expires };
}

export async function identify(db, request) {
  const token = request.headers.get('X-Play-Session') || '';
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  return db.prepare(`SELECT p.id, p.name, s.digest, s.expires FROM players p
    JOIN sessions s ON s.player_id = p.id WHERE s.digest = ? AND s.expires > ?`)
    .bind(await digest(token), Date.now()).first();
}
