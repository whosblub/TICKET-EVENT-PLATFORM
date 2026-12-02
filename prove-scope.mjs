// Bukti bug 2: POST /events cukup memakai scope events:write (tidak perlu events:read).
// Jalankan dari folder proyek:
//   $env:BASE_URL="https://<gateway>.up.railway.app"
//   $env:ADMIN_EMAIL="..."; $env:ADMIN_PASSWORD="..."
//   node prove-scope.mjs
const BASE = (process.env.BASE_URL || '').replace(/\/$/, '');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!BASE || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Isi dulu BASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD');
  process.exit(1);
}

async function tokenWithScope(scope) {
  const form = new URLSearchParams({ grant_type: 'password', client_id: 'ticketing-web', username: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  if (scope) form.set('scope', scope);
  const r = await fetch(`${BASE}/oauth/token`, { method: 'POST', body: form });
  const j = await r.json();
  if (!j.access_token) throw new Error(`login gagal (${r.status}): ${JSON.stringify(j)}`);
  return j;
}

const newEvent = (tag) => ({
  name: `Uji Scope ${tag} ${Date.now()}`, artist: 'Uji', venue: 'Uji', city: 'Uji', category: 'uji',
  startsAt: '2027-01-01T10:00:00Z', ticketTypes: [{ name: 'Reguler', price: 1000, total: 5 }],
});
const post = (token, tag) => fetch(`${BASE}/events`, {
  method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(newEvent(tag)),
});
const get = (token) => fetch(`${BASE}/events?limit=1`, { headers: { authorization: `Bearer ${token}` } });

let failed = 0;
const check = (ok, name, detail) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  -> ${detail}`); if (!ok) failed++; };

const writeOnly = await tokenWithScope('events:write');
console.log(`Token A scope: "${writeOnly.scope}"`);
const a = await post(writeOnly.access_token, 'write-only');
check(a.status === 201, 'POST /events dengan token events:write SAJA -> 201', `status=${a.status}`);
const a2 = await get(writeOnly.access_token);
check(a2.status === 403, 'GET /events dengan token events:write saja -> 403 (tidak punya hak baca)', `status=${a2.status}`);

const readOnly = await tokenWithScope('events:read');
console.log(`Token B scope: "${readOnly.scope}"`);
const b = await post(readOnly.access_token, 'read-only');
check(b.status === 403, 'POST /events dengan token events:read SAJA -> 403', `status=${b.status}`);
const b2 = await get(readOnly.access_token);
check(b2.status === 200, 'GET /events dengan token events:read saja -> 200', `status=${b2.status}`);

console.log(failed ? `\n${failed} pengujian GAGAL` : '\nSemua pengujian scope lulus');
process.exit(failed ? 1 : 0);
