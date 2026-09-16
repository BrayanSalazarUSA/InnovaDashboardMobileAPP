#!/usr/bin/env bash
#
# Deja android/ listo para compilar el APK.
#
#   ./scripts/preparar-android.sh
#   cd android && ./gradlew assembleRelease
#
# El google-services.json vive en config/ y NO dentro de android/, porque
# prebuild --clean borra esa carpeta entera y despues intenta leer de ahi el
# archivo que acaba de eliminar. Apuntando googleServicesFile a config/,
# prebuild lo copia solo.
set -euo pipefail

cd "$(dirname "$0")/.."

CONFIG="config/google-services.json"

if [ ! -f "$CONFIG" ]; then
  cat <<MSG

  [!] Falta $CONFIG

      Descargalo de Firebase Console:
        Configuracion del proyecto > Tus apps > Android > google-services.json

      El nombre del paquete debe ser exactamente:
        com.vinixius99.pendingreportsmobile

MSG
  exit 1
fi

ESPERADO=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['android']['package'])")
ENCONTRADO=$(python3 -c "
import json
d = json.load(open('$CONFIG'))
print('\n'.join(c['client_info']['android_client_info']['package_name'] for c in d['client']))
")

if ! echo "$ENCONTRADO" | grep -qx "$ESPERADO"; then
  cat <<MSG

  [!] El google-services.json no corresponde a esta app.

      app.json espera : $ESPERADO
      el archivo trae : $ENCONTRADO

MSG
  exit 1
fi

echo "  google-services.json verificado ($ESPERADO)"

# Un prebuild a medias deja android/ sin los recursos del icono y Gradle falla
# con "resource color/iconBackground not found". Se borra a mano por si acaso.
rm -rf android

echo "  regenerando android/ ..."
npx expo prebuild --platform android --clean

if [ ! -f android/app/google-services.json ]; then
  echo "  [!] prebuild no dejo el google-services.json en android/app/"
  exit 1
fi

# El APK tiene que quedar firmado con el keystore de Innova. Si se firma con la
# llave de depuracion que trae Expo, no se puede instalar encima del que ya
# tienen los agentes: "conflicto con un paquete" y tocaria desinstalar.
if [ ! -f credentials/keystore.properties ]; then
  cat <<'MSG'

  [!] Falta credentials/keystore.properties

      Sin ese archivo el APK se firma con la llave de depuracion de Android y
      NO se va a poder instalar encima de la version que ya tienen los agentes.

      Como conseguirlo: credentials/LEEME.md

MSG
  exit 1
fi

echo "  keystore de firma encontrado"

VERSION=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['version'])")
echo
echo "  Listo. Version $VERSION. Ahora:"
echo "      cd android && ./gradlew assembleRelease"
echo "      python3 scripts/verificar-firma.py"
echo
