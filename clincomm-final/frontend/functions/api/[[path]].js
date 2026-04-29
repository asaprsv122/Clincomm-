const API_ORIGIN = 'https://clincomm-expo-api.onrender.com';

function targetUrl(request, pathParam) {
  const incoming = new URL(request.url);
  const path = Array.isArray(pathParam) ? pathParam.join('/') : (pathParam || '');
  const target = new URL(`/api/${path}`, API_ORIGIN);
  target.search = incoming.search;
  return target;
}

export async function onRequest(context) {
  const request = context.request;
  const url = targetUrl(request, context.params.path);

  const headers = new Headers(request.headers);
  headers.set('X-Forwarded-Host', new URL(request.url).host);
  headers.set('X-Forwarded-Proto', 'https');

  return fetch(url, {
    method: request.method,
    headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    redirect: 'manual',
  });
}
