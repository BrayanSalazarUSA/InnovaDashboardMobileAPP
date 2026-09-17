#!/usr/bin/env bash
#
# Graba lo que dice Android cuando la app se cierra.
#
#   ./scripts/capturar-crash.sh
#
# Cuando la app muere por falta de memoria o por un fallo nativo, no queda nada
# en la pantalla de Diagnostico: la app se entera de su propia muerte demasiado
# tarde. Lo unico que lo sabe con certeza es el sistema, y esto es lo que lee su
# registro.
set -uo pipefail

cd "$(dirname "$0")/.."

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
ADB="$SDK/platform-tools/adb"
PAQUETE="com.vinixius99.pendingreportsmobile"
SALIDA="diagnostico/crash-$(date +%Y%m%d-%H%M).log"

if [ ! -x "$ADB" ]; then
  if command -v adb >/dev/null 2>&1; then
    ADB="$(command -v adb)"
  else
    cat <<MSG

  [!] No encontre adb.

      Suele estar en:  ~/Library/Android/sdk/platform-tools/adb
      Si el SDK esta en otro sitio:  export ANDROID_HOME=/ruta/al/sdk

MSG
    exit 1
  fi
fi

if ! "$ADB" get-state >/dev/null 2>&1; then
  cat <<'MSG'

  [!] No hay ningun telefono conectado.

  ---- POR CABLE ----
      1. Conecta el celular por USB.
      2. En el celular: Ajustes > Acerca del telefono > tocar 7 veces
         "Version de MIUI" (o "Numero de compilacion") para activar
         Opciones de desarrollo.
      3. Ajustes > Ajustes adicionales > Opciones de desarrollo >
         activar "Depuracion por USB".
      4. Acepta el aviso que sale en el celular al conectarlo.

      En Xiaomi tambien hay que activar "Instalar via USB" y, si aparece,
      "Depuracion USB (ajustes de seguridad)". Piden iniciar sesion con la
      cuenta Mi y tener datos moviles encendidos un momento.

  ---- SIN CABLE (Android 11 o mas nuevo) ----
      1. Opciones de desarrollo > "Depuracion inalambrica" > activar.
      2. Entrar ahi y tocar "Vincular dispositivo con codigo".
      3. En el Mac, con el codigo y la IP:PUERTO que muestra el celular:

           adb pair IP:PUERTO_DE_VINCULACION
           adb connect IP:PUERTO_DE_DEPURACION

         (son dos puertos distintos, el celular muestra los dos)
      4. Vuelve a correr este script.

MSG
  exit 1
fi

mkdir -p diagnostico

echo
echo "  Telefono conectado. Limpiando el registro..."
"$ADB" logcat -c >/dev/null 2>&1

cat <<MSG

  AHORA:
    1. Abre la app en el celular.
    2. Haz exactamente lo que la hace cerrarse (agregar fotos, elegir
       propiedad, abrir un borrador...).
    3. Cuando se cierre, vuelve aqui y presiona ENTER.

MSG

read -r _

echo "  Guardando el registro..."

{
  echo "===== MOTIVOS DE CIERRE QUE REPORTA ANDROID ====="
  "$ADB" shell dumpsys activity exit-info "$PAQUETE" 2>/dev/null | head -60

  echo
  echo "===== REGISTRO DE FALLOS ====="
  "$ADB" logcat -d -b crash 2>/dev/null | tail -200

  echo
  echo "===== ULTIMAS LINEAS RELEVANTES ====="
  "$ADB" logcat -d 2>/dev/null \
    | grep -iE "$PAQUETE|OutOfMemory|lowmemorykiller|ActivityManager: (Killing|ANR)|FATAL|ReactNative|Hermes" \
    | tail -200
} > "$SALIDA" 2>&1

echo
echo "  Listo: $SALIDA"
echo "  Pasame ese archivo y te digo exactamente que fue."
echo
