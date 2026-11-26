import '@fontsource/overpass/400.css';
import '@fontsource/overpass/600.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass/900.css';
import '@fontsource/overpass-mono/500.css';
import './estilos.css';

import { render } from 'preact';
import { App } from './ui/App';

render(<App />, document.getElementById('app')!);

// O service worker guarda os arquivos do app para ele abrir sem internet
// e permite "instalar" o painel na tela inicial do tablet.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Sem service worker o app continua funcionando, só não abre offline.
    });
  });
}
