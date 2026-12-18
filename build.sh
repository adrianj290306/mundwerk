#!/bin/sh
# Baut zwei Varianten aus src/:
#   mundwerk.html   – Einzeldatei (Claude-Artefakt / lokal öffnen), Schrift von Google Fonts
#   docs/index.html  – installierbare Web-App mit lokaler Schrift, Manifest und Offline-Cache
set -e
cd "$(dirname "$0")"
body(){
  for f in src/data/*.js; do printf '<script>\n'; cat "$f"; printf '\n</script>\n'; done
  printf '<script>\n'; cat src/app.js; printf '\n</script>\n'
}
{ cat src/shell-head.html; body; printf '</body>\n</html>\n'; } > mundwerk.html

# PWA: Google-Fonts-Zeilen durch lokale Schrift + Manifest ersetzen
{
  sed -e '/fonts.googleapis.com\|fonts.gstatic.com/d' \
      -e 's#<meta name="theme-color" content="\#0e1726">#&\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-192.png">\n<style>\n'"$(tr '\n' ' ' < src/fonts-local.css | sed 's/[#&]/\\&/g')"'\n</style>#' src/shell-head.html
  body
  printf '<script>\nif("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){var had=!!navigator.serviceWorker.controller,done=false;navigator.serviceWorker.addEventListener("controllerchange",function(){if(had&&!done){done=true;location.reload()}});navigator.serviceWorker.register("sw.js").catch(function(){})}\n</script>\n</body>\n</html>\n'
} > docs/index.html
VER=$(cat docs/index.html docs/manifest.webmanifest | sha256sum | cut -c1-10)
FONTS=$(cd docs && ls fonts/*.woff2 | sed 's/.*/"&"/' | paste -sd, -)
sed -e "s/__VERSION__/$VER/" -e "s#__FONTS__#$FONTS#" src/sw.template.js > docs/sw.js
echo "mundwerk.html: $(wc -c < mundwerk.html) Bytes · docs/index.html: $(wc -c < docs/index.html) Bytes · Cache $VER"
