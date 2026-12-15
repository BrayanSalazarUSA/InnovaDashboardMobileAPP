# Innova Monitoring Mobile 3.4.6

Preparado el 21 de octubre de 2026 para desplegar el 22 de octubre. No se ha desplegado ni instalado en celulares durante esta preparación.

## Archivos

- APK: `builds/innova-monitoring-3.4.6-release.apk`.
- Backend: `builds/release-3.4.6/innova-backend-3.4.6.jar`.
- Huellas de integridad: `builds/release-3.4.6/SHA256SUMS.txt`.
- Metadatos de la entrega: `builds/release-3.4.6/release.json`.
- Se conservan la APK 3.4.5 y una copia del JAR local anterior en `builds/release-3.4.6/backup/backend-local-anterior.jar`. Esa copia local no sustituye el respaldo del JAR realmente desplegado en producción.

Versión `3.4.6`, versionCode `30406`, paquete `com.vinixius99.pendingreportsmobile`. API de producción: `https://innova-dashboard.com:443/api`.

## Cambios incluidos

- La app permite reintentar el acceso sin la espera de 30 segundos por errores anteriores.
- El backend elimina el contador de intentos y el bloqueo de cinco minutos del acceso móvil. Las claves existentes, BCrypt y las comprobaciones de usuario y contraseña se conservan.
- El backend permite `POST /api/support-tickets/relationship-suggestions` a sesiones móviles autorizadas. Monitores y supervisores pueden consultar casos parecidos antes de crear un caso de soporte; se conservan la validación del dispositivo, la sesión, la identidad y el acceso a la propiedad. No se habilitan otras operaciones administrativas.
- Se sigue intentando quitar el audio de los videos de galería. Si el procesador no está disponible, falla o devuelve un resultado inválido, el envío continúa con el archivo original, que puede conservar audio.
- Se conservan los archivos originales del borrador. Un fallo al limpiar temporales no convierte un envío correcto en un error.
- Se mantiene la propagación de fallos reales de red o del servidor; no se informa éxito cuando el servidor rechaza el reporte.
- Para compilar el backend se corrigieron dos llamadas de `PublicRequestFormService` a los métodos existentes `Building.getLat()` y `Building.getLon()`, conservando las claves `latitude` y `longitude` de la respuesta.

## Validación

- Backend: compilación y empaquetado Maven correctos; 107 pruebas unitarias pasaron, sin fallos ni omisiones. No se arrancó el contexto de producción (`InnovaApplicationTests`).
- App: pasaron `silent-video-upload.cjs`, `mobile-evidence-rules.cjs` y `mobile-resilience.cjs`.
- APK release compilada correctamente. Firma v2 verificada con `apksigner` y huella habitual de Innova. Paquete, versión y versionCode verificados con `aapt`; incluye cuatro arquitecturas y Android API 24–36.
- El bundle contiene la API de producción; no contiene la dirección local de pruebas ni activa `EXPO_PUBLIC_CONTROLLED_LOCAL`.
- Lint de los directorios de código de la app: cero errores y seis advertencias en archivos ajenos a estos cambios.
- Se conserva la configuración empaquetada del backend: `mobile.access.enforced=true` y `evidence.capture.legacy-enabled=true`.
- No se modificó la base de datos. No se realizó una instalación ni una prueba física en Android.

## Despliegue del 22 de octubre

1. Respaldar el JAR que está realmente en producción y anotar la versión instalada en los celulares.
2. Verificar las huellas desde `builds/release-3.4.6` con `shasum -a 256 -c SHA256SUMS.txt`.
3. Desplegar el JAR preparado mediante el procedimiento habitual del backend. Conservar la configuración y las variables del entorno existente. No requiere una migración SQL por estos cambios.
4. Comprobar el inicio de sesión del dashboard, el acceso móvil y la recepción de capturas desde un PC. Crear un caso de soporte con una cuenta Monitor y comprobar la consulta de casos parecidos, la creación y las fotos. La corrección de soporte y la retirada del bloqueo de cinco minutos requieren este JAR; actualizar solo la APK no las activa en el servidor.
5. Instalar la APK sobre la app existente en un celular de prueba, sin desinstalar ni borrar datos. La retirada de la espera local de 30 segundos requiere esta APK.
6. Confirmar que el usuario mantiene su clave y puede iniciar sesión. En una cuenta de prueba, introducir varias claves incorrectas y después la correcta, sin esperas entre intentos.
7. Enviar un reporte con fotos y el video de galería que antes fallaba. Comprobar que el reporte y todos sus adjuntos llegaron y se pueden abrir. Si se envió el original por fallo de procesamiento, puede tener audio.
8. Revisar que los borradores y las evidencias del PC sigan funcionando. Si pasa la prueba en un celular, distribuir la APK al resto del equipo.

## Volver atrás

Si el backend presenta un problema, restaurar el JAR respaldado de producción. Las contraseñas y reportes no se modifican por este cambio. Para volver a una APK anterior instalada mediante actualización, Android exige compilar ese código con un versionCode mayor que `30406`; no desinstalar para evitar perder borradores o la autorización del equipo.
