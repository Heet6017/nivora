// Cloudflare Pages Function: forwards /api/* to the Railway backend so the browser talks to one
// origin. Cookies stay first-party and no CORS is needed.
// Env: BACKEND_URL (e.g. https://nivora-api.up.railway.app), PROXY_SECRET (shared with backend).

const HOP_BY_HOP = ['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'host'];

export async function onRequest({ request, env }) {
  if (!env.BACKEND_URL) {
    return Response.json({ error: 'Backend is not configured.' }, { status: 503 });
  }
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, env.BACKEND_URL);
  const headers = new Headers(request.headers);
  for (const h of HOP_BY_HOP) headers.delete(h);
  headers.set('x-forwarded-host', url.host);
  headers.set('x-forwarded-proto', 'https');
  if (env.PROXY_SECRET) headers.set('x-nivora-proxy', env.PROXY_SECRET);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const response = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? request.body : undefined,
    redirect: 'manual',
  });
  return new Response(response.body, response);
}
