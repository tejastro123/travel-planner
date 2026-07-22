const CACHE_NAME = 'getready-v12';
const PRECACHE = [
  '/',
  '/index.html',
  '/pages/share.html',
  '/pages/landing.html',
  '/pages/pricing.html',
  '/pages/changelog.html',
  '/pages/about.html',
  '/pages/blog.html',
  '/pages/careers.html',
  '/pages/press.html',
  '/pages/help.html',
  '/pages/contact.html',
  '/pages/privacy.html',
  '/pages/terms.html',
  '/css/design-tokens.css',
  '/css/layout.css',
  '/css/components.css',
  '/css/pages.css',
  '/js/app.js',
  '/js/chat.js',
  '/js/features.js',
  '/js/features-medium.js',
  '/js/advanced.js',
  '/js/polish.js',
  '/js/helpers.js',
  '/js/pages/home.js',
  '/js/pages/flights.js',
  '/js/pages/stays.js',
  '/js/pages/explore.js',
  '/js/pages/events.js',
  '/js/pages/itinerary.js',
  '/js/pages/budget.js',
  '/js/pages/more.js',
  '/js/pages/trips.js',
  '/js/pages/stats.js',
  '/js/pages/smart-packing.js',
  '/js/pages/emergency.js',
  '/js/pages/timezone.js',
  '/js/pages/saved-places.js',
  '/js/pages/documents.js',
  '/js/pages/calendar-export.js',
  '/js/pages/trip-map.js',
  '/js/pages/photo-journal.js',
  '/js/pages/print-itinerary.js',
  '/js/pages/currency.js',
  '/js/pages/checkin.js',
  '/js/pages/loyalty.js',
  '/js/pages/profile.js',
  '/js/pages/settings.js',
  '/js/pages/not-found.js',
  '/js/pages/forgot-password.js',
  '/js/pages/compare.js',
  '/js/pages/weather-history.js',
  '/js/pages/crowds.js',
  '/js/pages/travel-freq.js',
  '/manifest.json',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/pages/offline.html',
  '/pages/404.html',
  '/sw.js'
];

// Install — precache app shell
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch strategies
self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);

  // Skip non-GET and cross-origin API calls
  if (request.method !== 'GET') return;
  if (url.origin !== location.origin && !url.hostname.includes('unpkg.com') && !url.hostname.includes('fonts.googleapis.com') && !url.hostname.includes('fonts.gstatic.com')) return;

  // API requests — network only, offline fallback
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(request).catch(() =>
        new Response(JSON.stringify({ error: 'Offline', detail: 'Network unavailable. Please check your connection.' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    return;
  }

  // Navigation requests — network first, cache fallback (SPA)
  if (request.mode === 'navigate') {
    e.respondWith(
      fetch(request)
        .then(response => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
          return response;
        })
        .catch(() => caches.match('/pages/offline.html'))
    );
    return;
  }

  // Static assets — cache first, network fallback
  const allowedHosts = ['unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
  const isCacheable = url.origin === location.origin || allowedHosts.some(h => url.hostname.includes(h));
  e.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (isCacheable && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then(c => c.put(request, clone));
        }
        return response;
      });
    })
  );
});
