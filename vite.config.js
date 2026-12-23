import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// react-scripts generated build/service-worker.js, which src/registerServiceWorker.js
// registers. This writes a small one that does the same job: cache the built files,
// serve them cache-first, and wait for old tabs to close before updating.
function serviceWorker() {
  return {
    name: 'service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(options, bundle) {
      const files = Object.keys(bundle);
      const version = createHash('sha256')
        .update(files.join() + bundle['index.html'].source)
        .digest('hex')
        .slice(0, 8);
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: `const PREFIX = 'app:' + self.registration.scope + ':';
const CACHE = PREFIX + '${version}';
const INDEX = new URL('index.html', self.location).href;
const FILES = ${JSON.stringify(files)}.map(file => new URL(file, self.location).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(url => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const isPage = request.mode === 'navigate' && !/\\.[^/]*$/.test(new URL(request.url).pathname);
  const url = isPage ? INDEX : request.url;
  // Anything that is not a built file, such as remote images, is left to the browser.
  if (!FILES.includes(url)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(cache => cache.match(url))
      .then(hit => hit || fetch(request))
  );
});
`,
      });
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  // react-scripts built for the "homepage" sub-path and served development from /.
  base:
    command === 'build' || isPreview
      ? new URL(pkg.homepage).pathname.replace(/\/?$/, '/')
      : '/',
  plugins: [react(), serviceWorker()],
  server: { port: 3000 },
  build: { outDir: 'build' },
  test: { environment: 'jsdom', globals: true },
}));
