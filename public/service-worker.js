/* Network-only PWA. No CacheStorage, IndexedDB, replay queue, personalized HTML or API interception.
   A navigation that cannot reach the network gets a static, anonymous document. */
const messages = {
  he: ['rtl', 'אין חיבור לאינטרנט', 'NEXT TOUCH זקוקה לחיבור כדי להציג ולשמור מידע. לאחר החיבור, בדקו את מצב הפעולה האחרונה לפני ניסיון נוסף.', 'חזרה למסך הראשי'],
  en: ['ltr', 'You are offline', 'NEXT TOUCH needs a connection to load and save data. Once connected, check the last action before trying again.', 'Open home'],
  ru: ['ltr', 'Нет подключения к интернету', 'Для загрузки и сохранения данных NEXT TOUCH нужен интернет. После подключения проверьте последнее действие перед повтором.', 'На главную'],
};
function offlineDocument(language) {
  const lang = Object.hasOwn(messages, language) ? language : 'en';
  const [dir, title, description, retry] = messages[lang];
  return new Response(`<!doctype html><html lang="${lang}" dir="${dir}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b1428"><title>NEXT TOUCH — ${title}</title><style>*{box-sizing:border-box}body{margin:0;background:#0b1428;color:#fff;font:16px/1.55 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:24px; padding-top:max(24px,env(safe-area-inset-top));padding-bottom:max(24px,env(safe-area-inset-bottom))}main{width:min(100%,410px);border:1px solid #35476a;border-radius:28px;padding:28px;background:#172644}h1{font-size:clamp(25px,7vw,34px);line-height:1.2}p{color:#d7e1f0}strong{display:block;font-size:22px;letter-spacing:-.04em;font-style:italic}i{color:#e3ff46}a{display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:16px;background:#e3ff46;color:#0b1428;text-decoration:none;font-weight:700;margin-top:24px}a:focus-visible{outline:3px solid white;outline-offset:4px}</style><main><strong dir="ltr">NEXT TOUCH<i>.</i></strong><h1>${title}</h1><p>${description}</p><a href="/">${retry}</a></main></html>`, {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate' || new URL(request.url).origin !== self.location.origin) return;
  // Keep all API and non-document requests under normal browser handling. No background sync.
  event.respondWith(fetch(request, {cache:'no-store'}).catch(() => offlineDocument((self.navigator.language || 'en').split('-')[0])));
});
