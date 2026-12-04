// Visto! — service worker: notifiche e copertine.
// L'app (index.html) NON viene mai salvata, così gli aggiornamenti restano immediati.
// Le COPERTINE (TMDB e TVmaze) invece si tengono sul telefono: dal secondo avvio compaiono subito, anche senza rete.
const IMGCACHE = 'visto-copertine-v1', MAX = 1500;
const isImg = u => /^https:\/\/(image\.tmdb\.org|static\.tvmaze\.com)\//.test(u);
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !isImg(r.url)) return; // tutto il resto passa dritto in rete
  e.respondWith(caches.open(IMGCACHE).then(async c => {
    const hit = await c.match(r.url);
    if (hit) return hit;
    try {
      const res = await fetch(r.url, {mode: 'cors', credentials: 'omit'});
      if (res.ok){ c.put(r.url, res.clone()); if (Math.random() < .03) pota(c); }
      return res;
    } catch(_){ return fetch(r); }
  }));
});
async function pota(c){ const k = await c.keys(); for (let i = 0; i < k.length - MAX; i++) await c.delete(k[i]); }
self.addEventListener('message', e => { // l'app chiede di preparare in anticipo le copertine (in silenzio, poche alla volta)
  if (e.data?.tipo !== 'prepara' || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(IMGCACHE).then(async c => {
    const urls = e.data.urls.filter(isImg);
    for (let i = 0; i < urls.length; i += 6) await Promise.all(urls.slice(i, i + 6).map(async u => {
      if (await c.match(u)) return;
      try { const res = await fetch(u, {mode: 'cors', credentials: 'omit'}); if (res.ok) await c.put(u, res); } catch(_){}
    }));
  }));
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json(); } catch(_) { d = {title: 'Visto!', body: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.title || 'Visto!', {
    body: d.body || '', icon: 'icona-192.png', badge: 'icona-192.png', tag: d.tag, data: {url: d.url || './'}
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data && e.notification.data.url || './';
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(ws => {
    // 2.76: se l'app è già aperta le si chiede di mostrare il titolo della notifica, altrimenti si apre direttamente lì
    for (const w of ws) if ('focus' in w) return w.focus().then(f => (f || w).postMessage({tipo: 'apri', url}));
    return clients.openWindow(url);
  }));
});
