const CACHE = 'latet-nahagim-4d44e300bc93';
const SHELL = './index.html';
const LISTS = 'latet-nahagim-lists', NAMES = './names.enc';
const SHEET = './sheet.html';
const ASSETS = [SHELL, SHEET, './manifest.webmanifest',
                './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, {cache: 'reload'})))).then(freshLists)
    .catch(err => { if (err !== 'no lists') throw err; }).then(() => self.skipWaiting()));
});

async function freshLists() {
  let res;
  try { res = await fetch(NAMES, {cache: 'no-cache'}); } catch (err) { throw 'no lists'; }
  if (!res.ok) throw 'no lists';
  await (await caches.open(LISTS)).put(NAMES, res.clone());
  return res;
}

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== LISTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);
  if (url.pathname === new URL(NAMES, self.location).pathname) {
    const net = freshLists();
    net.catch(() => {});
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => {
      const hit = url.search ? null : await caches.match(NAMES);
      return hit || net.catch(() => Response.error());
    })());
    return;
  }
  const sheet = new URL(req.url).pathname === new URL(SHEET, self.location).pathname;
  const page = sheet ? SHEET : req.mode === 'navigate' ? SHELL : req;
  e.respondWith((async () => {
    const hit = await caches.match(page);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && res.type === 'basic') {
        const c = await caches.open(CACHE);
        await c.put(page, res.clone());
      }
      return res;
    } catch (err) {
      if (req.mode === 'navigate' && !sheet) {
        const shell = await caches.match(SHELL);
        if (shell) return shell;
      }
      throw err;
    }
  })());
});
