// عامل الخدمة: بيخلي التطبيق يفتح ويشتغل بدون إنترنت بعد أول زيارة.
// رقم النسخة بيتحط وقت البناء، فالكاش القديم بيتشال تلقائيًا
// والنسخة الجديدة بتوصل للجهاز بدل ما يفضل يخدم نسخة قديمة.

const VERSION = '1a024e5b8881';
const CACHE = `cra-${VERSION}`;

const SHELL = [
    './',
    './index.html',
    './main.js',
    './main.css',
    './manifest.webmanifest',
    './fonts/plex-arabic-400-arabic.woff2',
    './fonts/plex-arabic-400-latin.woff2',
    './fonts/plex-arabic-500-arabic.woff2',
    './fonts/plex-arabic-500-latin.woff2',
    './fonts/plex-arabic-600-arabic.woff2',
    './fonts/plex-arabic-600-latin.woff2',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './icons/maskable-512.png',
    './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        // كل عنصر لوحده، عشان لو واحد فشل ما يمنعش الباقي من التخزين.
        await Promise.all(SHELL.map(async (url) => {
            try {
                const response = await fetch(url, { cache: 'reload' });
                if (response && response.ok) await cache.put(url, response);
            } catch (error) {
                // بدون إنترنت أثناء التثبيت: الباقي بيكمل، والمحاولة بتتعاد في التشغيل الجاي.
            }
        }));
        await self.skipWaiting();
    })());
});

self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
        await self.clients.claim();
    })());
});

// الشبكة الأول للصفحة والملفات الأساسية، والكاش بديل لما الشبكة تغيب.
// الخطوط والأيقونات من الكاش الأول لأنها ما بتتغيرش كتير.
async function networkFirst(request) {
    const cache = await caches.open(CACHE);
    try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;
        const shell = await cache.match('./index.html', { ignoreSearch: true });
        if (shell && request.mode === 'navigate') return shell;
        throw error;
    }
}

async function cacheFirst(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone());
    return response;
}

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;

    if (request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html')) {
        event.respondWith(networkFirst(request));
        return;
    }
    if (/\.(woff2|png|jpg|jpeg|svg|ico)$/i.test(url.pathname)) {
        event.respondWith(cacheFirst(request));
        return;
    }
    event.respondWith(networkFirst(request));
});
