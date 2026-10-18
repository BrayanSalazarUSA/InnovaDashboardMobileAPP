# Entrega de control de celulares — 16 de octubre de 2026

## Artefactos finales

- APK: `builds/innova-monitoring-3.4.5-release.apk`
  - Versión: `3.4.5`
  - Version code: `30405`
  - API incluida: `https://innova-dashboard.com:443/api`
  - SHA-256: `bf9385b4f82765152983ed4e04c51699c57f20cbd1a13458f757f1a0d01b24e8`
- Backend: `/Users/brayansalazaring/Projects/BackendInnovamonitoring/target/InnovaApplication-0.0.1-SNAPSHOT.jar`
  - SHA-256: `463a1a6faff1249ace2041727d9eeae20be7434d2b411003bb875fc31fc8cf21`

Ambos proyectos están en la rama `codex/controlled-mobile-access`. No se realizó ningún despliegue ni se modificó la base de datos de producción durante la generación de estos archivos.

## Comportamiento incluido

- `mobile.access.enforced=true`: las APK antiguas y las instalaciones no autorizadas quedan bloqueadas en las APIs operativas.
- La instalación nueva solicita autorización, recibe un nombre de equipo y solo funciona después de aprobarla en `/mobile-control`.
- La sesión del operador se conserva durante su turno y el backend valida instalación, sesión y usuario.
- El responsable se preselecciona con el usuario conectado y puede cambiarse al crear el reporte cuando se carga por otra persona.
- Un Monitor solo puede editar durante 6 horas los reportes donde figura como responsable y no puede reasignarlos.
- Un Supervisor o Admin puede editar cualquier reporte y corregir su responsable, incluso después de 6 horas.
- `evidence.capture.legacy-enabled=true` mantiene funcionando los capturadores actuales sin actualizarlos. La excepción se limita a la carga y consulta de estado del capturador. Debe considerarse temporal porque esas dos rutas no exigen la nueva credencial.

## Orden del despliegue

1. Conservar una copia del JAR que está actualmente en producción para poder volver atrás.
2. Desplegar el JAR nuevo y reiniciar el backend.
3. Verificar que el dashboard web permita iniciar sesión y abrir `/mobile-control`.
4. Verificar que continúe llegando una captura de un PC.
5. Instalar la APK 3.4.5 en un solo celular de prueba. Escribir el nombre acordado, enviar la solicitud y aprobarla desde `/mobile-control`.
6. Iniciar sesión en ese celular, crear un reporte corto y comprobar la regla de edición según el rol.
7. Publicar el frontend web preparado por el propietario.
8. Si las verificaciones pasan, enviar la APK por WhatsApp e instalarla en los demás celulares de la sala.

## Validación realizada

- 75 pruebas seleccionadas del backend pasaron, incluidas autorización de instalaciones, sesiones, aislamiento de rutas, evidencias y permisos de edición.
- El JAR se empaquetó correctamente y se comprobó que contiene `mobile.access.enforced=true` y `evidence.capture.legacy-enabled=true`.
- El lint de la app terminó con 0 errores y 4 advertencias preexistentes en archivos ajenos a este cambio.
- Las pruebas de resiliencia móvil pasaron: turnos, borradores concurrentes, cambio de operador, persistencia de fotos y videos, recuperación y reintentos.
- La APK release se generó correctamente para Android 24–36 y cuatro arquitecturas.
- Se verificaron paquete, versión, firma y API incluida. La APK no contiene direcciones localhost.
- No se realizó una prueba física de instalación en un Android durante esta preparación.

## Regreso a la versión anterior

Si el backend nuevo presenta un problema, detenerlo y restaurar el JAR anterior. Esto revierte la protección inmediatamente sin borrar instalaciones ni reportes guardados en la base. La APK 3.4.5 puede permanecer instalada, pero sus funciones nuevas que dependen del backend actualizado deben probarse otra vez después de restaurar el servicio.
