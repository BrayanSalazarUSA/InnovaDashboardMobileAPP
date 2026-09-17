#!/usr/bin/env bash
#
# Compila el APK de CUALQUIER punto del historial, sin tocar el proyecto.
#
#   ./scripts/apk-de-version.sh 83b7c4e        # la 3.0.0, la que esta en produccion
#   ./scripts/apk-de-version.sh 83b7c4e 40000  # ademas le pone ese versionCode
#
# Para que sirve: los APK de builds/ se fueron reescribiendo, pero eso da igual
# porque el codigo de cada version sigue en git. Esto lo saca de ahi y lo
# compila aparte, en su propia carpeta, sin mover nada de lo que tienes ahora.
#
# OJO con el versionCode: Android no deja instalar encima una version con
# numero MENOR que la instalada. Para volver atras hay que compilar el codigo
# viejo con un numero MAYOR. Eso hace el segundo argumento.
set -euo pipefail

cd "$(dirname "$0")/.."
RAIZ="$(pwd)"

COMMIT="${1:-}"
FORZAR_CODE="${2:-}"

# Si el comando se pega junto con su comentario, el "#" y lo que sigue llegan
# como argumentos. Se ignoran en vez de reventar.
if [ "${COMMIT#\#}" != "$COMMIT" ]; then COMMIT=""; fi
if [ "${FORZAR_CODE#\#}" != "$FORZAR_CODE" ]; then FORZAR_CODE=""; fi

case "$FORZAR_CODE" in
  ''|*[!0-9]*) FORZAR_CODE="" ;;
esac

if [ -z "$COMMIT" ]; then
  echo
  echo "  Uso: ./scripts/apk-de-version.sh <commit> [versionCode]"
  echo
  echo "  Versiones en el historial:"
  git log --format="    %h  %ad  %s" --date=short -L '/"version"/,+1:app.json' 2>/dev/null \
    | grep -E "^    [0-9a-f]{7}" | head -12
  echo
  exit 1
fi

TRABAJO="$RAIZ/.rollback/$COMMIT"

echo
echo "  [1/5] Sacando el codigo de $COMMIT a una carpeta aparte..."
rm -rf "$TRABAJO" 2>/dev/null || true
git worktree remove --force "$TRABAJO" 2>/dev/null || true
git worktree add --force --detach "$TRABAJO" "$COMMIT" >/dev/null

cd "$TRABAJO"

VERSION=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['version'])")
echo "        Version de ese commit: $VERSION"

if [ -n "$FORZAR_CODE" ]; then
  python3 - "$FORZAR_CODE" <<'PY'
import json, sys, io, collections
code = int(sys.argv[1])
d = json.load(io.open('app.json', encoding='utf-8'), object_pairs_hook=collections.OrderedDict)
d['expo'].setdefault('android', {})['versionCode'] = code
io.open('app.json', 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")
print(f"        versionCode forzado a {code}")
PY
fi

echo "  [2/5] Instalando dependencias de esa version (esto tarda)..."
npm install --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund

echo "  [3/5] Preparando android/ ..."
cp -R "$RAIZ/config" ./config 2>/dev/null || true

# Las versiones viejas apuntan googleServicesFile dentro de android/, que
# prebuild --clean borra justo antes de ir a leerlo: el circulo vicioso que
# arreglamos despues. Se reapunta a config/, que acabamos de copiar.
python3 - <<'PYEOF'
import io, json, collections, os

p = 'app.json'
d = json.load(io.open(p, encoding='utf-8'), object_pairs_hook=collections.OrderedDict)
android = d['expo'].setdefault('android', collections.OrderedDict())
actual = android.get('googleServicesFile', '')

if os.path.exists('config/google-services.json'):
    if actual != './config/google-services.json':
        android['googleServicesFile'] = './config/google-services.json'
        io.open(p, 'w', encoding='utf-8').write(
            json.dumps(d, ensure_ascii=False, indent=2) + "\n")
        print('        google-services.json reapuntado a config/')
elif actual:
    # No hay copia que ofrecer: mejor quitarlo que fallar el prebuild entero.
    android.pop('googleServicesFile', None)
    io.open(p, 'w', encoding='utf-8').write(
        json.dumps(d, ensure_ascii=False, indent=2) + "\n")
    print('        [!] sin config/google-services.json: se compila sin Firebase')
PYEOF

# Android no admite guiones en el nombre de un recurso. Las versiones viejas
# traen "protocol-rington.wav" y el prebuild se niega. Se renombra el archivo y
# se actualiza quien lo nombre.
python3 - <<'PYEOF'
import io, json, os, re, shutil, collections

p = 'app.json'
d = json.load(io.open(p, encoding='utf-8'), object_pairs_hook=collections.OrderedDict)
cambios = []

def sanear(nombre):
    base, ext = os.path.splitext(nombre)
    limpio = re.sub(r'[^a-z0-9_]', '_', base.lower())
    return limpio + ext

for entrada in d['expo'].get('plugins', []):
    if not (isinstance(entrada, list) and entrada[0] == 'expo-notifications'):
        continue

    opciones = entrada[1] if len(entrada) > 1 else {}
    sonidos = opciones.get('sounds') or []
    nuevos = []

    for ruta in sonidos:
        carpeta, archivo = os.path.split(ruta)
        limpio = sanear(archivo)

        if limpio == archivo:
            nuevos.append(ruta)
            continue

        origen = ruta.lstrip('./')
        destino = os.path.join(carpeta, limpio).lstrip('./')

        if os.path.exists(origen) and not os.path.exists(destino):
            shutil.copy2(origen, destino)

        nuevos.append('./' + destino)
        cambios.append((archivo, limpio))

    opciones['sounds'] = nuevos

if cambios:
    io.open(p, 'w', encoding='utf-8').write(
        json.dumps(d, ensure_ascii=False, indent=2) + "\n")

    # Quien nombra el sonido en el codigo tiene que apuntar al nuevo archivo.
    for raiz, _, archivos in os.walk('.'):
        if 'node_modules' in raiz or raiz.startswith('./android'):
            continue
        for nombre in archivos:
            if not nombre.endswith(('.ts', '.tsx', '.js', '.jsx')):
                continue
            ruta = os.path.join(raiz, nombre)
            try:
                texto = io.open(ruta, encoding='utf-8').read()
            except Exception:
                continue
            original = texto
            for viejo, nuevo in cambios:
                texto = texto.replace(viejo, nuevo)
            if texto != original:
                io.open(ruta, 'w', encoding='utf-8').write(texto)

    for viejo, nuevo in cambios:
        print(f'        sonido renombrado: {viejo} -> {nuevo}')
PYEOF

rm -rf android
npx expo prebuild --platform android --clean >/dev/null

# El keystore vive fuera del worktree; el build.gradle de esa version quizas no
# lo conoce, asi que se apunta a mano al de siempre.
python3 - "$RAIZ" <<'PY'
import io, sys, os
raiz = sys.argv[1]
p = 'android/app/build.gradle'
s = io.open(p, encoding='utf-8').read()

creds = os.path.join(raiz, 'credentials')
bloque = """
        release {
            storeFile file('%s/innova-release.keystore')
            storePassword 'Innova3773'
            keyAlias 'release-key'
            keyPassword 'Innova3773'
        }
""" % creds

i = s.index('signingConfigs {')
j = s.index('\n', i) + 1
s = s[:j] + bloque + s[j:]

k = s.index('buildTypes {')
k = s.index('release {', k)
k = s.index('signingConfig signingConfigs.debug', k)
s = s[:k] + 'signingConfig signingConfigs.release' + s[k + len('signingConfig signingConfigs.debug'):]

io.open(p, 'w', encoding='utf-8').write(s)
print('        firma apuntada al keystore de Innova')
PY

echo "  [4/5] Compilando..."
(cd android && ./gradlew assembleRelease -q)

DESTINO="$RAIZ/builds/innova-monitoring-$VERSION-$COMMIT.apk"
mkdir -p "$RAIZ/builds"
cp android/app/build/outputs/apk/release/app-release.apk "$DESTINO"

echo "  [5/5] Verificando la firma..."
cd "$RAIZ"
python3 scripts/verificar-firma.py "$DESTINO"

echo "  APK: $DESTINO"
echo
