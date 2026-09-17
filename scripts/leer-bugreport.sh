#!/usr/bin/env bash
#
# Saca lo util de un informe de errores de Xiaomi (*#*#284#*#*).
#
#   ./scripts/leer-bugreport.sh ~/Downloads/bugreport-xxx.zip
#
# El zip trae cientos de megas de registros de todo el telefono. Esto se queda
# solo con lo que habla de nuestra app.
set -uo pipefail

cd "$(dirname "$0")/.."

ZIP="${1:-}"
PAQUETE="com.vinixius99.pendingreportsmobile"
SALIDA="diagnostico/bugreport-$(date +%Y%m%d-%H%M).log"

if [ -z "$ZIP" ] || [ ! -f "$ZIP" ]; then
  cat <<'MSG'

  Uso:  ./scripts/leer-bugreport.sh /ruta/al/bugreport.zip

  Como generarlo en el Xiaomi, sin cable:
    1. Marca  *#*#284#*#*  en el telefono (marcador de llamadas).
       La pantalla parpadea y empieza a recolectar; tarda un minuto.
    2. El archivo queda en  Almacenamiento interno > MIUI > debug_log
       (a veces en  Documentos > MIUI > debug_log).
    3. Pasalo al Mac: cable USB, Google Drive, o mandatelo por correo.

  IMPORTANTE: genera el informe JUSTO DESPUES de que la app se cierre,
  sin reiniciar el telefono. El registro se va sobrescribiendo.

MSG
  exit 1
fi

mkdir -p diagnostico
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo
echo "  Descomprimiendo..."
unzip -o -q "$ZIP" -d "$TMP" 2>/dev/null

echo "  Buscando lo de la app..."

{
  echo "===== FALLOS (java crash / tombstone) ====="
  grep -rhiE "FATAL EXCEPTION|OutOfMemoryError|$PAQUETE" "$TMP" 2>/dev/null \
    | grep -viE "^Binary file" | tail -300

  echo
  echo "===== MEMORIA Y CIERRES FORZADOS ====="
  grep -rhiE "lowmemorykiller|am_kill|Killing .*$PAQUETE|ActivityManager:.*$PAQUETE" "$TMP" 2>/dev/null \
    | tail -120
} > "$SALIDA" 2>&1

LINEAS=$(wc -l < "$SALIDA" | tr -d ' ')

echo
echo "  Listo: $SALIDA  ($LINEAS lineas)"
if [ "$LINEAS" -lt 5 ]; then
  echo "  [!] Salio casi vacio: puede que el informe se genero muy tarde."
  echo "      Reproduce el cierre y genera el informe enseguida."
fi
echo
