import { api } from './api.mjs';

// The bundler embeds the same static build that GitHub Pages serves.
const files = __STATIC_FILES__;
export default {
  async fetch(request, env) {
    const {pathname} = new URL(request.url);
    if (pathname.startsWith('/api/')) return api(request, env.DB);
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    if (!Object.hasOwn(files, name)) return new Response('Not found', {status:404});
    const [type, body] = files[name];
    return new Response(request.method === 'HEAD' ? null : body, {headers:{
      'Content-Type': type, 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
      'Cache-Control':'no-cache'
    }});
  }
};
