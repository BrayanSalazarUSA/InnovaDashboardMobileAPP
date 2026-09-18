#!/usr/bin/env bash
#
# Deja el celular listo para probar los cambios al instante.
#
#   ./scripts/probar-en-celular.sh            # compila e instala la app de desarrollo
#   ./scripts/probar-en-celular.sh servidor   # solo levanta el servidor
#
# Expo Go no sirve para este proyecto: la app usa modulos nativos (video,
# galeria, Firebase) que Expo Go no trae compilados, de ahi el mensaje de
# incompatibilidad. Esto compila TU app en modo desarrollo: se instala una vez
# y despues cada cambio guardado aparece en el celular en segundos.
#
# Y lo que mas falta hace hoy: en modo desarrollo los errores salen en pantalla
# con el detalle completo, en vez de cerrar la app sin decir nada.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ "${1:-}" = "servidor" ]; then
  echo
  echo "  Levantando el servidor. Abre la app Innova en el celular y"
  echo "  escanea el codigo QR (o entra por la IP que aparece abajo)."
  echo
  exec npx expo start --dev-client
fi

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
ADB="$SDK/platform-tools/adb"

cat <<'MSG'

  ANTES DE SEGUIR, en el celular de pruebas:

    Desinstala la app Innova que tengas instalada.

    La version de desarrollo se firma con otra llave y Android no deja
    tener las dos. En el celular de pruebas no importa; en los de los
    agentes NO se instala esta version.

  Presiona ENTER cuando la hayas desinstalado (o Ctrl+C para salir).
MSG

read -r _

echo
echo "  [1/3] Preparando android/ ..."
./scripts/preparar-android.sh

echo "  [2/3] Compilando la app de desarrollo (tarda la primera vez)..."
(cd android && ./gradlew assembleDebug)

APK="android/app/build/outputs/apk/debug/app-debug.apk"

if [ -x "$ADB" ] && "$ADB" get-state >/dev/null 2>&1; then
  echo "  [3/3] Instalando en el celular conectado..."
  "$ADB" install -r "$APK"
else
  echo "  [3/3] No hay celular conectado por USB."
  echo "        Pasa este archivo al celular e instalalo a mano:"
  echo "          $(pwd)/$APK"
fi

cat <<'MSG'

  LISTO. De aqui en adelante:

    ./scripts/probar-en-celular.sh servidor

  Abres la app en el celular, escaneas el QR una vez, y cada cambio que
  guardes se ve al instante. No hay que volver a compilar salvo que se
  agregue una libreria nueva.

MSG
