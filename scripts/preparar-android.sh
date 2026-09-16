#!/usr/bin/env bash
#
# Deja android/ listo para compilar el APK.
#
#   ./scripts/preparar-android.sh
#   cd android && ./gradlew assembleRelease
#
# android/ esta en el .gitignore y prebuild --clean la borra entera, asi que el
# google-services.json vive en config/ y se copia despues. De lo contrario se
# pierde en cada regeneracion, que es justo lo que paso antes.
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

# Validacion que habria evitado el problema del paquete duplicado.
ESPERADO=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['android']['package'])")
ENCONTRADO=$(python3 -c "
import json
d = json.load(open('$CONFIG'))
nombres = [c['client_info']['android_client_info']['package_name'] for c in d['client']]
print('\n'.join(nombres))
")

if ! echo "$ENCONTRADO" | grep -qx "$ESPERADO"; then
  cat <<MSG

  [!] El google-services.json no corresponde a esta app.

      app.json espera : $ESPERADO
      el archivo trae : $ENCONTRADO

      Gradle va a fallar con "No matching client found for package name".
      Registra la app en Firebase con el paquete correcto y vuelve a
      descargar el archivo.

MSG
  exit 1
fi

echo "  google-services.json verificado ($ESPERADO)"
echo "  regenerando android/ ..."
npx expo prebuild --platform android --clean

cp "$CONFIG" android/app/google-services.json
echo "  google-services.json copiado a android/app/"

VERSION=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['version'])")
echo
echo "  Listo. Version $VERSION. Ahora:"
echo "      cd android && ./gradlew assembleRelease"
echo "      APK en android/app/build/outputs/apk/release/app-release.apk"
echo
