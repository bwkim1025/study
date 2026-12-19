// Study PWA: network-first reading, cache-first app assets.
// Cache Storage is shared by every app on an origin. Never search or clear it
// globally: a sibling GitHub Pages app must keep its own offline content.
const BASE = new URL('./', self.location.href).pathname;
const CACHE_PREFIX = `study:${encodeURIComponent(BASE)}:`;
const CACHE_VERSION = `${CACHE_PREFIX}v39`;
// v30: 2026-11-25 과목당 한 항목 형식(review 질환 정리 배지, 중요도 점수·한계·기전·진단·치료 블록) 파서 반영.
// v22: Spoqa Han Sans Neo(Regular·Medium·Bold)를 앱 셸과 함께 저장. 네트워크 대기는 v21과 같음.
const NET_WAIT_MS = 4000;
const ASSET_VERSION = '?v=15';
const RAW_ORIGIN = 'https://raw.githubusercontent.com';
const RAW_BRIEFINGS = '/bwkim1025/study/main/briefings/';

const APP_SHELL = [BASE, BASE + 'index.html', BASE + 'assets/reading-desk.css?v=2',
  BASE + 'assets/reading-desk.js?v=2', BASE + 'assets/clinical-book.webp',
  BASE + 'assets/edition.css?v=1', BASE + 'assets/edition.js?v=1'];
const VISUAL_ASSETS = ['assets/content-visuals.js', 'assets/content-visuals.css']
  .map((path) => BASE + path + '?v=19');
const LISTEN_ASSETS = ['assets/podcast-listen.js?v=27', 'assets/podcast-listen.css?v=26', 'assets/podcast-listen.json']
  .map((path) => BASE + path);
const FONT_ASSETS = [
  'assets/fonts/SpoqaHanSansNeo-Regular.woff2',
  'assets/fonts/SpoqaHanSansNeo-Medium.woff2',
  'assets/fonts/SpoqaHanSansNeo-Bold.woff2',
].map((path) => BASE + path);
const PRECACHE_ASSETS = [
  'manifest.json',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-512-maskable.png',
  'icon-hero-348.webp',
  'favicon.ico',
].map((path) => BASE + path + ASSET_VERSION).concat(VISUAL_ASSETS)
  .concat([BASE + 'collab.html', BASE + 'assets/collab-core.js?v=18', BASE + 'assets/collab.js?v=18']);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    // Keep the previous worker if the shell or its visual renderer cannot load.
    // cache:'reload' — 브라우저 HTTP 캐시(GitHub Pages 10분)에 남은 옛 파일을 새 캐시에 담지 않게
    await cache.addAll([...APP_SHELL, ...VISUAL_ASSETS, ...FONT_ASSETS, ...LISTEN_ASSETS].map((url) => new Request(url, { cache: 'reload' })));
    await Promise.all(PRECACHE_ASSETS.filter((url) => !VISUAL_ASSETS.includes(url)).map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch((error) => {
        console.warn('[study sw] optional precache skipped', url, error.message);
      })
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    // v13 used an unscoped cache name. Only the actual deployed /study/ worker
    // may remove that exact legacy cache; previews and sibling apps cannot.
    const canRemoveLegacy =
      self.location.origin === 'https://bwkim1025.github.io' &&
      BASE === '/study/' &&
      self.registration.scope === 'https://bwkim1025.github.io/study/';
    const keys = await caches.keys();
    // Keep previously opened articles available through an offline upgrade.
    const current = await caches.open(CACHE_VERSION);
    const old = keys.filter(k => k.startsWith(CACHE_PREFIX) && k !== CACHE_VERSION).reverse();
    for (const key of old) {
      try {
        const previous = await caches.open(key);
        for (const request of await previous.keys()) {
          const url = new URL(request.url);
          const articles = url.origin === self.location.origin ? BASE + 'briefings/' : url.origin === RAW_ORIGIN ? RAW_BRIEFINGS : null;
          if (!articles || !url.pathname.startsWith(articles)) continue;
          const name = url.pathname.slice(articles.length);
          if (name !== 'index.json' && !/^\d{4}-\d{2}-\d{2}(?:-day[123])?\.md$/.test(name)) continue;
          if (await current.match(request)) continue;
          const response = await previous.match(request);
          if (response?.ok) await current.put(request,response);
        }
        await caches.delete(key);
      } catch (_) {
        // Keep the original cache if quota prevents migration.
      }
    }
    if (canRemoveLegacy && keys.includes('study-v13')) await caches.delete('study-v13');
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

async function readCache(request) {
  try {
    const cache = await caches.open(CACHE_VERSION);
    return await cache.match(request);
  } catch (_) {
    // A storage restriction must not prevent a successful network request.
    return undefined;
  }
}

async function saveResponse(request, response) {
  if (!response || !response.ok) return;
  try {
    const cache = await caches.open(CACHE_VERSION);
    await cache.put(request, response.clone());
  } catch (_) {
    // Quota/private-browsing failures are non-fatal.
  }
}

function unavailable(isMarkdown) {
  return new Response(
    isMarkdown ? 'This briefing is not available offline.' : 'This resource is not available offline.',
    { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}

async function fromNetwork(request, isMarkdown) {
  const response = await fetch(request);
  // A host's SPA/404 fallback must never be cached or rendered as a briefing.
  if (isMarkdown && /text\/html/i.test(response.headers.get('Content-Type') || '')) {
    return new Response('The briefing could not be loaded as Markdown.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  await saveResponse(request, response);
  return response;
}

async function cachedFor(request, isNavigation, isMarkdown) {
  const cached = await readCache(request);
  if (cached) return cached;
  // Only a real page navigation can use the app shell. Markdown, images,
  // JSON and ordinary HTML fetches must never receive index.html instead.
  if (isNavigation && !isMarkdown) return await readCache(BASE + 'index.html') || await readCache(BASE);
  return undefined;
}

// v21: 네트워크 우선이되, 저장본이 있으면 NET_WAIT_MS까지만 기다린다. 늦게 온 새 응답도 끝까지 받아 저장한다(다음에 열 때 새것).
async function networkFirst(event, request, { isNavigation, isMarkdown }) {
  const net = fromNetwork(request, isMarkdown);
  event.waitUntil(net.catch(() => {}));
  const cached = await cachedFor(request, isNavigation, isMarkdown);
  if (!cached) {
    try { return await net; } catch (_) { return unavailable(isMarkdown); }
  }
  const quick = await Promise.race([net.catch(() => null), new Promise((resolve) => setTimeout(() => resolve(null), NET_WAIT_MS))]);
  return quick && quick.status < 500 ? quick : cached;
}

async function cacheFirst(request) {
  const cached = await readCache(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    await saveResponse(request, response);
    return response;
  } catch (_) {
    return unavailable(false);
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  const isOurApp = url.origin === self.location.origin && url.pathname.startsWith(BASE);
  const isBriefingRaw = url.origin === RAW_ORIGIN &&
    url.pathname.startsWith(RAW_BRIEFINGS) && url.pathname.endsWith('.md');
  if (!isOurApp && !isBriefingRaw) return;
  // Let the browser negotiate byte ranges for playback and seeking.
  if (isOurApp && (request.headers.has('range') || url.pathname.endsWith('.mp3'))) return;

  const isMarkdown = url.pathname.endsWith('.md');
  const isNavigation = request.mode === 'navigate' || request.destination === 'document';
  const isDailyIndex = url.pathname === BASE + 'briefings/index.json' || url.pathname === BASE + 'assets/podcast-listen.json';
  if (isNavigation || isMarkdown || isDailyIndex || url.pathname.endsWith('.html')) {
    event.respondWith(networkFirst(event, request, { isNavigation, isMarkdown }));
  } else {
    event.respondWith(cacheFirst(request));
  }
});
