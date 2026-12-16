const CACHE_NAME = 'orderbridge-offline-catalogue-v1'
const CATALOGUE_PATH = '/api/demo/catalogue/offline'
const ROOT_URL = new URL('/', self.location.origin).href

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(name => name.startsWith('orderbridge-offline-catalogue-') && name !== CACHE_NAME)
      .map(name => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (url.pathname === CATALOGUE_PATH) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME)
      let response
      try {
        response = await fetch(request)
      } catch (error) {
        const cached = await cache.match(request)
        if (cached) {
          const headers = new Headers(cached.headers)
          headers.set('x-orderbridge-cache', 'hit')
          return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers })
        }
        throw error
      }
      if (!response.ok) return response
      try {
        await cache.put(request, response.clone())
        return response
      } catch {
        const headers = new Headers(response.headers)
        headers.set('x-orderbridge-cache-store', 'failed')
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
      }
    })())
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME)
      try {
        const response = await fetch(request)
        if (response.ok) {
          try {
            await cache.put(request, response.clone())
            await cache.put(ROOT_URL, response.clone())
          } catch {}
        }
        return response
      } catch (error) {
        const cached = await cache.match(request) || await cache.match(ROOT_URL)
        if (cached) return cached
        throw error
      }
    })())
    return
  }

  if (['script', 'style', 'font', 'image'].includes(request.destination)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME)
      try {
        const response = await fetch(request)
        if (response.ok) {
          try {
            await cache.put(request, response.clone())
          } catch {}
        }
        return response
      } catch (error) {
        const cached = await cache.match(request)
        if (cached) return cached
        throw error
      }
    })())
  }
})
