# credentials/

Aqui va el keystore con el que se firma el APK. **No se sube a git.**

## Por que importa

Android no deja actualizar una app si la firma cambia. Todas las versiones que
ya estan instaladas en los telefonos de los agentes (1.0.6, 1.0.7, 1.0.8) estan
firmadas con este certificado:

```
CE:B4:91:04:5C:7D:69:04:D2:1C:48:98:06:E1:F5:00:EB:D7:6E:FD:FB:CD:6E:3A:20:60:09:C6:69:E4:7F:88
CN=Brayana, OU=Innovatech Corp, O=Innovatech, L=Sabaneta, ST=Antioquia, C=CO
```

Si el APK sale firmado con otra llave, al instalarlo sale **"No se instalo la
app debido a un conflicto con un paquete"** y la unica salida seria desinstalar,
perdiendo sesion y configuracion en cada telefono.

La plantilla de Expo firma el release con `android/app/debug.keystore`, que es
la llave de depuracion publica de Android (la misma en todas las maquinas del
mundo). Por eso un `assembleRelease` sin estos archivos genera un APK que no se
puede instalar encima.

## Que hay aqui

1. `innova-release.keystore` — el keystore. Huella verificada contra los APK
   1.0.6/1.0.7/1.0.8: coincide.

2. `keystore.properties` con sus datos (alias `release-key`).

OJO: el keystore de EAS (`3A:A8:0D:F9...`) **no** es este. Las versiones que
estan instaladas nunca las compilo EAS, se compilaron en el Mac con esta llave.
Si algun dia se compila con EAS, el APK no se va a poder instalar encima.

## Comprobar antes de repartir

```
python3 scripts/verificar-firma.py
```

Dice si el APK recien compilado se va a poder instalar encima o no. Correrlo
siempre antes de mandarlo por WhatsApp: repartir un APK con la firma mala
significa 20 telefonos que no pueden actualizar.

## Copia de seguridad

Este keystore no se puede regenerar. Si se pierde, ninguna version futura se
podra instalar encima de la que ya tienen los agentes: habria que desinstalar
app por app.

Se recupero de la copia del proyecto que estaba en iCloud despues de que un
`prebuild --clean` borrara la carpeta `android/` del Mac, que era donde vivia.
Por eso ahora vive aqui, fuera de `android/`: ningun prebuild la vuelve a tocar.

Aun asi, guardar una copia fuera de este computador.
