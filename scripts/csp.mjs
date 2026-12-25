// Сувора Content-Security-Policy для зібраного сайту. GitHub Pages не дає задати HTTP-заголовки, тому політика живе в <meta>.
// У `npm run dev` вона не додається: Vite там вставляє власні інлайн-скрипти й тримає WebSocket.
import { createHash } from 'node:crypto';

// куди застосунку дозволено звертатися: власний сайт, база, вхід Firebase, проксі ШІ й запасний ШІ. Новий сервіс — новий рядок тут
export const CONNECT_HOSTS = [
  'https://project-x-5e16a-default-rtdb.europe-west1.firebasedatabase.app',
  'https://identitytoolkit.googleapis.com',
  'https://securetoken.googleapis.com',
  'https://askme-ai.yedvinn.workers.dev',
  'https://text.pollinations.ai',
];

// хеші інлайн-скриптів сторінки: виконаються лише вони, вставлений ззовні скрипт браузер заблокує
export const inlineScriptHashes = (html) => [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script[^>]*>/gi)]
  .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);

export const buildCsp = (html) => [
  "default-src 'self'",
  ["script-src 'self'", ...inlineScriptHashes(html)].join(' '),
  "style-src 'self' 'unsafe-inline'", // React і сторінка задають розміри й кольори атрибутом style
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  ["connect-src 'self'", ...CONNECT_HOSTS].join(' '),
  "worker-src 'self'",
  "manifest-src 'self'",
  "form-action 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  'upgrade-insecure-requests',
].join('; ');

const META = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/;
export const applyCsp = (html) => {
  if (!META.test(html)) throw new Error('index.html: немає <meta http-equiv="Content-Security-Policy">');
  return html.replace(META, (_, open, close) => open + buildCsp(html) + close);
};

export const cspPlugin = () => ({ name: 'askme-csp', apply: 'build', transformIndexHtml: { order: 'post', handler: applyCsp } });
