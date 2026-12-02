import { defineMiddleware } from 'astro:middleware';
import { site } from '../site.config.mjs';
import { withBase } from './lib/paths.mjs';
import { htmlWithBase } from './lib/html-base.mjs';

export const onRequest = defineMiddleware(async (_context, next) => {
  const response = await next();
  if (site.base === '/') return response;
  const headers = new Headers(response.headers);
  const location = headers.get('location');
  if (location) headers.set('location', withBase(location, site.base));
  if (!headers.get('content-type')?.includes('text/html')) return new Response(response.body, { status: response.status, headers });
  headers.delete('content-length');
  return new Response(htmlWithBase(await response.text(), site.base), { status: response.status, headers });
});
