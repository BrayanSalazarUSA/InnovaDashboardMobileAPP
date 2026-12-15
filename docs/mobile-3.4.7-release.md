# Innova Monitoring Mobile 3.4.7

Preparado el 22 de octubre de 2026. Sustituye la entrega móvil 3.4.6 como versión recomendada para distribuir. No se ha desplegado ni instalado durante esta revisión.

## Archivos

- APK: `builds/innova-monitoring-3.4.7-release.apk`.
- Backend: `builds/release-3.4.7/innova-backend-3.4.7.jar`. Su contenido es idéntico al JAR 3.4.6 actualizado con la corrección de soporte (SHA-256 `68b0a1c7e33a461efed018fab753a1b34188b57b05346f7cfcac6a7b446e4a03`). No hay cambios adicionales del backend en esta revisión.
- Integridad y metadatos: `builds/release-3.4.7/SHA256SUMS.txt` y `builds/release-3.4.7/release.json`.

Versión `3.4.7`, versionCode `30407`, paquete `com.vinixius99.pendingreportsmobile`, API `https://innova-dashboard.com:443/api`. Conserva la firma habitual para actualizar sobre la app instalada sin desinstalarla.

## Revisión final de recuperación

- Los reportes nuevos usan las copias persistentes de las evidencias guardadas en el borrador, en lugar de depender de la caché de la galería.
- Una respuesta HTTP correcta sin un número válido de reporte no se considera confirmación. El formulario no elimina el borrador en ese caso; el identificador estable del envío se conserva para el reintento.
- Una creación parcial conserva el borrador incluso cuando el servidor indica `status=partial` sin contadores de archivos pendientes.
- Al editar un reporte, un fallo de subida o de vinculación de capturas del PC conserva el formulario abierto. Los archivos que el servidor confirmó se retiran de la lista de pendientes para no volver a subirlos en el siguiente intento desde ese formulario.
- Si un caso de soporte se creó pero una foto falló, se conserva su número y el formulario con las fotos pendientes. El reintento actualiza el caso confirmado en lugar de crear otro.
- Un caso de soporte sin número de confirmación válido tampoco se da por completado.

Se conservan las correcciones anteriores: acceso sin bloqueos por intentos fallidos, consulta móvil de casos de soporte relacionados y envío del video original cuando falla quitarle el audio. Las contraseñas actuales no cambian.

## Comprobaciones

- Pasaron cuatro suites móviles: `silent-video-upload.cjs`, `submission-recovery.cjs`, `mobile-evidence-rules.cjs` y `mobile-resilience.cjs`.
- Incluyen respuestas incompletas, error de red, evidencias faltantes, creación parcial, reintento de una edición con archivos pendientes, recuperación de fotos de soporte y fallo del procesador de audio.
- Lint de los directorios de código: cero errores y seis advertencias en archivos ajenos a estos ajustes.
- El backend conserva el artefacto verificado con 107 pruebas unitarias correctas. No se modificó ni se arrancó la base de datos de producción.
- Los reintentos de soporte después de perder la respuesta inicial del servidor siguen siendo un caso ambiguo: antes de repetir una creación sin número de confirmación, consultar la lista para comprobar si ya existe. El número confirmado sí se conserva para reintentar fotos.
- No se realizó una prueba física de instalación ni de envío en un Android durante esta preparación.

## Antes de distribuir

1. Respaldar el JAR real de producción. La copia local anterior conservada en `builds/release-3.4.6/backup/` no acredita qué binario está desplegado.
2. Verificar las huellas desde `builds/release-3.4.7` con `shasum -a 256 -c SHA256SUMS.txt`.
3. Si todavía no está desplegado el JAR con la corrección de soporte y la retirada de bloqueos, desplegar el JAR de esta entrega. Conservar la configuración del entorno; estos cambios no requieren una migración SQL.
4. Instalar la APK sobre la aplicación existente en un solo celular de prueba, conservando sus datos.
5. Probar acceso con una contraseña existente, un reporte con seguimiento largo, fotos, el video de cámara que fallaba y capturas del PC. Comprobar el reporte y cada archivo en el dashboard.
6. Con un reporte de prueba, cortar y recuperar la conexión para verificar que el borrador siga disponible y que el reintento conserve el identificador del envío. En una edición de prueba con fallo parcial, reintentar desde el formulario y comprobar que solo se envían los pendientes.
7. Crear un caso de soporte con cuenta Monitor. Si una foto falla después de confirmar el número, reintentar desde el mismo formulario y comprobar que completa el mismo caso.
8. Distribuir al resto del equipo después de comprobar estos flujos en el celular.

Una caída real de red o del servidor puede impedir una subida. Las comprobaciones automatizadas reducen los fallos conocidos y verifican la recuperación; no sustituyen esta prueba física ni garantizan disponibilidad de la red.
