#!/usr/bin/env python3
"""
Dice con que llave quedo firmado un APK, o que llave hay dentro de un keystore.

Android no deja actualizar una app si la firma cambia: sale "No se instalo la
app debido a un conflicto con un paquete" y el agente tendria que desinstalar,
perdiendo sesion y configuracion. Este script se corre ANTES de repartir el APK.

    python3 scripts/verificar-firma.py                 # el APK que dejo Gradle
    python3 scripts/verificar-firma.py otro.apk
    python3 scripts/verificar-firma.py llave.jks       # pregunta la clave

Para buscar el keystore perdido en el computador:

    find ~ -name "*.jks" -o -name "*.keystore" 2>/dev/null | grep -v node_modules

y pasarle cada uno a este script hasta que la huella coincida.
"""

import getpass
import hashlib
import struct
import subprocess
import sys
from pathlib import Path

# Huella de la llave con la que se firmaron todas las versiones que ya estan
# instaladas en los telefonos (1.0.6, 1.0.7, 1.0.8...).
# CN=Brayana, O=Innovatech, Sabaneta, Antioquia.
HUELLA_BUENA = (
    "CE:B4:91:04:5C:7D:69:04:D2:1C:48:98:06:E1:F5:00:"
    "EB:D7:6E:FD:FB:CD:6E:3A:20:60:09:C6:69:E4:7F:88"
)

# La llave de depuracion que trae la plantilla de Expo. Es publica y la misma en
# todas las maquinas: si un APK sale firmado con esta, no se puede instalar
# encima de lo que ya tienen los agentes.
HUELLA_DEBUG = (
    "FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:"
    "9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C"
)

POR_DEFECTO = "android/app/build/outputs/apk/release/app-release.apk"


def _tramos(buf):
    """Secuencia de bloques con longitud de 4 bytes por delante."""
    salida = []
    pos = 0
    while pos < len(buf):
        (largo,) = struct.unpack_from("<I", buf, pos)
        pos += 4
        salida.append(buf[pos:pos + largo])
        pos += largo
    return salida


def huella(ruta):
    datos = Path(ruta).read_bytes()

    fin = datos.rfind(b"PK\x05\x06")
    if fin < 0:
        raise ValueError("no parece un APK")

    (directorio,) = struct.unpack_from("<I", datos, fin + 16)
    tamano, magia = struct.unpack_from("<Q16s", datos, directorio - 24)
    if magia != b"APK Sig Block 42":
        raise ValueError("el APK no trae firma v2/v3")

    pos = directorio - tamano - 8 + 8
    bloques = {}
    while pos < directorio - 24:
        (largo,) = struct.unpack_from("<Q", datos, pos)
        pos += 8
        (ident,) = struct.unpack_from("<I", datos, pos)
        bloques[ident] = datos[pos + 4:pos + largo]
        pos += largo

    bloque = bloques.get(0x7109871A) or bloques.get(0xF05368C0)
    if bloque is None:
        raise ValueError("el APK no trae firma v2/v3")

    firmante = _tramos(_tramos(bloque)[0])[0]
    datos_firmados = _tramos(firmante)[0]
    certificado = _tramos(_tramos(datos_firmados)[1])[0]

    digest = hashlib.sha256(certificado).hexdigest().upper()
    return ":".join(digest[i:i + 2] for i in range(0, len(digest), 2))


def huella_keystore(ruta):
    """Lee la huella de un .jks/.keystore con keytool."""
    clave = getpass.getpass("  Clave del keystore (storePassword): ")

    salida = subprocess.run(
        ["keytool", "-list", "-v", "-keystore", str(ruta), "-storepass", clave],
        capture_output=True,
        text=True,
    ).stdout

    for linea in salida.splitlines():
        if "SHA256:" in linea:
            return linea.split("SHA256:")[1].strip()

    raise ValueError("keytool no devolvio ninguna huella (clave equivocada?)")


def main():
    ruta = sys.argv[1] if len(sys.argv) > 1 else POR_DEFECTO

    if not Path(ruta).exists():
        print(f"\n  [!] No existe {ruta}\n")
        return 1

    es_keystore = Path(ruta).suffix.lower() in (".jks", ".keystore")
    actual = huella_keystore(ruta) if es_keystore else huella(ruta)

    print(f"\n  {'Keystore' if es_keystore else 'APK':9}: {ruta}")
    print(f"  {'Huella':9}: {actual}\n")

    if actual == HUELLA_BUENA:
        print("  OK. Es la llave correcta: se instala encima de lo que ya")
        print("      tienen los agentes.\n")
        return 0

    if actual == HUELLA_DEBUG:
        print("  [!] Firmado con la llave de depuracion de Android.")
        print("      Este APK NO se va a poder instalar encima: sale")
        print('      "conflicto con un paquete" y tocaria desinstalar.')
        print("      Falta credentials/keystore.properties (ver credentials/LEEME.md).\n")
        return 1

    print("  [!] Llave desconocida. No sirve para actualizar la app instalada.")
    print(f"      Se esperaba: {HUELLA_BUENA}\n")
    return 1


if __name__ == "__main__":
    sys.exit(main())
