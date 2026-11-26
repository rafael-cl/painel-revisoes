/*
 * Service worker do Painel de Revisões.
 *
 * Estratégia "rede primeiro": com internet, sempre busca a versão mais nova
 * do app e guarda uma cópia. Sem internet, usa a cópia guardada. Assim uma
 * atualização publicada no GitHub Pages chega na próxima abertura, e o app
 * continua abrindo no tablet mesmo offline.
 *
 * Só arquivos do próprio site passam por aqui. O Firebase cuida sozinho da
 * parte offline dos dados.
 */

const CACHE = 'painel-revisoes-v1';
const ESSENCIAIS = ['./', './index.html', './manifest.webmanifest', './icones/icone.svg'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const req = evento.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  evento.respondWith(
    fetch(req)
      .then((resposta) => {
        if (resposta.ok) {
          const copia = resposta.clone();
          caches.open(CACHE).then((c) => c.put(req, copia));
        }
        return resposta;
      })
      .catch(async () => {
        const guardada = await caches.match(req, { ignoreSearch: true });
        if (guardada) return guardada;
        if (req.mode === 'navigate') return (await caches.match('./index.html')) ?? Response.error();
        return Response.error();
      }),
  );
});
