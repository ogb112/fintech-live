/** Post-build: agrega al index.html los datos para que la web se pueda instalar como app. */
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'dist', 'index.html');
// Asegura que los archivos de /public (ícono, manifiesto, service worker) estén en la salida.
const pub = path.join(__dirname, '..', 'public');
for (const f of fs.readdirSync(pub)) {
  const dst = path.join(__dirname, '..', 'dist', f);
  if (!fs.existsSync(dst)) fs.copyFileSync(path.join(pub, f), dst);
}
let html = fs.readFileSync(file, 'utf8');
if (html.includes('manifest.webmanifest')) process.exit(0);
const head = `
<link rel="manifest" href="/manifest.webmanifest" />
<link rel="icon" type="image/png" href="/favicon.png" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta name="theme-color" content="#0A0D14" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Fintech Live" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<script>
  // El aviso de instalación de Android puede llegar antes de que cargue la app: se guarda para usarlo después.
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__pwaPrompt = e; window.dispatchEvent(new Event('pwa-ready')); });
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
</script>
`;
html = html.replace('</head>', head + '</head>');
// viewport con notch (iPhone)
html = html.replace(/<meta name="viewport" content="([^"]*)"/, (m, c) => (c.includes('viewport-fit') ? m : `<meta name="viewport" content="${c}, viewport-fit=cover"`));
fs.writeFileSync(file, html);
console.log('PWA: index.html listo');
