const SHARE_CACHE_NAME = 'perfectbyte-share-target-v1';
const SHARE_PAYLOAD_KEY = '/_shared_target_file';

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/target-size') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const sharedFile = formData.get('file');
          if (sharedFile && typeof sharedFile === 'object' && 'arrayBuffer' in sharedFile) {
            const cache = await caches.open(SHARE_CACHE_NAME);
            const filename = encodeURIComponent(sharedFile.name || 'shared-file');
            await cache.put(
              SHARE_PAYLOAD_KEY,
              new Response(sharedFile, {
                headers: {
                  'Content-Type': sharedFile.type || 'application/octet-stream',
                  'X-Shared-Filename': filename,
                },
              })
            );
          }
        } catch (err) {
          console.warn('PWA share_target interception failed:', err);
        }
        return Response.redirect('/target-size?shared=1', 303);
      })()
    );
  }
});
