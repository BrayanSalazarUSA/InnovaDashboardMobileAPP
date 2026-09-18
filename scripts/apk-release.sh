#!/usr/bin/env bash
#
# Compila el APK para repartir, verifica la firma y lo deja con nombre de
# version en builds/.
#
#   ./scripts/apk-release.sh
#
# Se verifica la firma SIEMPRE antes de entregar nada: un APK firmado con otra
# llave no se instala encima del que tienen los agentes y toca desinstalar.
set -euo pipefail

cd "$(dirname "$0")/.."

VERSION=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['version'])")
CODE=$(python3 -c "import json;print(json.load(open('app.json'))['expo']['android']['versionCode'])")

echo
echo "  Compilando la version $VERSION ($CODE)..."
(cd android && ./gradlew assembleRelease)

ORIGEN="android/app/build/outputs/apk/release/app-release.apk"
DESTINO="builds/innova-monitoring-$VERSION-release.apk"

mkdir -p builds
cp "$ORIGEN" "$DESTINO"

python3 scripts/verificar-firma.py "$DESTINO"

echo "  Archivo para pasar al celular:"
echo "     $(pwd)/$DESTINO"
echo
