# Innova Monitoring Mobile 3.4.8

Preparado el 22 de octubre de 2026. Esta entrega sustituye a 3.4.7 y conserva sus correcciones de recuperación de reportes. No se ha desplegado ni instalado durante esta preparación.

## Archivos

- APK: `builds/innova-monitoring-3.4.8-release.apk`, versionCode `30408`.
- Backend: `builds/release-3.4.8/innova-backend-3.4.8.jar`.
- Integridad y metadatos: `builds/release-3.4.8/SHA256SUMS.txt` y `release.json`.
- API: `https://innova-dashboard.com:443/api`; paquete y firma de producción habituales.

## Reutilizar capturas del PC

- Las capturas disponibles o ya vinculadas pueden utilizarse en otros reportes. La validación deja de considerar el estado `LINKED` como motivo de rechazo.
- Cada reporte obtiene su propia copia del archivo y su miniatura, cuando está disponible. No se mueve ni se borra la captura original, ni se reemplaza la evidencia del primer reporte.
- Los nombres canónicos de las nuevas copias incluyen el ID de la captura. Permiten reconocer una copia ya adjunta al mismo reporte y resolver sus capturas sin añadir tablas ni columnas.
- Se conserva la primera asociación y su auditoría en `evidence_captures`; las copias posteriores se reconocen en las evidencias de cada reporte. Las asociaciones anteriores a esta versión siguen siendo compatibles.
- La vinculación bloquea transaccionalmente las capturas seleccionadas para serializar usos simultáneos. Los IDs repetidos en la misma solicitud cuentan una sola vez.
- Una captura archivada, inválida o inexistente sigue rechazándose. El mensaje identifica su número y estación cuando están disponibles; reutilizar no recupera archivos eliminados del almacenamiento.

## Errores y soporte remoto

- Los mensajes distinguen comprobar requisitos, guardar el borrador, preparar evidencias, enviar, actualizar y adjuntar capturas.
- Se distinguen una sesión terminada (`401`) y una operación rechazada por permisos (`403`). Un permiso denegado ya no se presenta como una contraseña o sesión caducada.
- El backend identifica el nombre del archivo que falló al subir evidencias y el ID/estación de la captura que falló al copiarse. Si el fallo es de conexión durante un envío por lote, no se inventa cuál archivo lo provocó.
- Los reportes parcialmente guardados muestran su número y los archivos o capturas pendientes. Conservan el formulario o borrador para completar el mismo reporte.
- El diálogo de error de reportes incluye una referencia seleccionable y el botón **Copiar para soporte**. Copia fecha, versión, operación, número de reporte si existe, identificador del envío y detalle del fallo; no copia el contenido del reporte, contraseñas ni cabeceras de autenticación.
- Los errores de creación y fotos de soporte también ofrecen información copiable; las fotos conservan su nombre y tipo reales.
- Los detalles técnicos de SQL/Hibernate se reservan para soporte. El mensaje principal explica el resultado y la siguiente acción sin atribuir una causa que todavía no se conoce.
- Se identifican falta de espacio local y rechazo por tamaño máximo del servidor. No se informa que un borrador quedó guardado si falló su copia local.
- El diálogo de reportes admite desplazamiento para mensajes largos y conserva los botones accesibles.

## Validación

- Backend: compilación y empaquetado correctos; **114 pruebas unitarias** pasaron, incluidas reutilización en dos reportes, compatibilidad con asociaciones antiguas, reintentos sin copias repetidas, rechazo de archivadas o IDs inexistentes y fallo del almacenamiento con identificación de captura.
- Pasaron cinco suites móviles: `submission-errors.cjs`, `submission-recovery.cjs`, `silent-video-upload.cjs`, `mobile-evidence-rules.cjs` y `mobile-resilience.cjs`.
- Lint: cero errores y seis advertencias preexistentes en archivos ajenos a estos cambios.
- `tsc --noEmit` sigue bloqueado por 23 errores en otros archivos del proyecto. No reporta errores en los archivos TypeScript modificados en esta entrega; no se presenta el chequeo global como aprobado.
- No se realizaron peticiones de creación de reportes a producción ni operaciones sobre S3 real durante las pruebas. No se modificó la base de datos ni su esquema.
- No había un dispositivo Android conectado. El nuevo diálogo no tiene una validación visual en un dispositivo o emulador autenticado; las pruebas automatizadas no sustituyen esa comprobación.

## Despliegue y prueba

1. Conservar el JAR realmente desplegado y verificar `SHA256SUMS.txt` desde `builds/release-3.4.8`.
2. Desplegar el JAR 3.4.8 manteniendo la configuración del entorno. **No requiere una migración SQL.** La reutilización de capturas necesita este backend; la APK por sí sola no cambia la validación anterior.
3. Instalar la APK sobre la aplicación existente en un celular de prueba. No desinstalar ni borrar datos.
4. Crear dos reportes de prueba con la misma captura del PC y comprobar en el dashboard que ambos conservan su archivo. Reintentar la vinculación al mismo reporte y comprobar que no aparece otra copia.
5. Provocar en una cuenta/reporte de prueba un corte de conexión y verificar el texto, la conservación del borrador y el contenido de **Copiar para soporte**. Comprobar nombres largos, tema claro/oscuro y tamaño de letra aumentado.
6. Comprobar una edición con evidencias pendientes, un caso de soporte y el video de galería que antes fallaba al quitarle audio.
7. Distribuir al resto del equipo después de validar esos flujos en el celular.

Conserva las limitaciones documentadas de recuperación: si se pierde la respuesta inicial al crear un caso de soporte y no hay número confirmado, revisar la lista antes de repetir la creación. Ninguna mejora de mensajes garantiza disponibilidad de red o almacenamiento.
