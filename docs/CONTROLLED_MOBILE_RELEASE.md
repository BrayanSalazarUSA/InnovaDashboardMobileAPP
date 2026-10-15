# Entrega de acceso controlado — 15 de octubre de 2026

## Archivos y ramas

- APK: `builds/innova-monitoring-3.4.3-release.apk`, versión 3.4.3 / 30403, paquete y certificado habituales de Innova. API: `https://innova-dashboard.com:443/api`.
- App, backend y dashboard: rama `codex/controlled-mobile-access` de cada proyecto.
- Capturador: rama `codex/controlled-capture-access` de InnovaEvidenceCapture. Ejecutable actualizado: `publish/controlled-access/InnovaEvidenceCapture.exe`; guía: `GUIA-ACCESO-CONTROLADO.md` de ese repositorio.

SHA-256 de la APK: `62bedadc8a836c0e1f38469de64f110ffa53a5f5463052693e7d384e06ba9152`.

El propietario generará/desplegará el JAR y enviará la APK por WhatsApp. No se desplegó nada, no se instalaron aplicaciones en equipos reales y no se eliminaron registros anteriores.

## Orden del corte

1. Actualizar/configurar primero el capturador de los PCs siguiendo su guía. Crear una clave aleatoria privada de al menos 32 caracteres y configurar la misma en el entorno del backend como `INNOVA_CAPTURE_API_KEY` y en cada capturador actualizado. No incluir esa clave en la APK, el dashboard ni el grupo de WhatsApp.
2. Desplegar el dashboard actualizado. Ingresar en `/mobile-control` para obtener la sesión administrativa que ahora también se envía a la API y al WebSocket en producción.
3. Configurar la conexión de producción a MySQL en el servidor. El archivo base del repositorio aún apunta a la copia local; no subir la base de pruebas ni sus cuentas ficticias.
4. Generar el JAR con la rama indicada del backend e iniciarlo con `--spring.profiles.active=controlled-production`. Este perfil activa `mobile.access.enforced=true` y exige la clave del capturador. No combinarlo con `controlled-local`. El perfil predeterminado sigue compatible: generar el JAR sin activar el perfil protegido no realiza el corte.
5. Comprobar acceso administrativo, subida de una captura desde un PC y rechazo de una APK antigua antes de distribuir a todos los celulares.
6. Enviar la APK nueva a los cinco celulares, pedir los nombres acordados y autorizar cada solicitud desde el panel. Luego cada operador inicia sesión con su usuario del turno.
7. Conservar los registros viejos hasta comprobar las cinco instalaciones; su limpieza se deja para otra intervención.

## Qué debe hacer el operador

Instalar la APK, abrirla, escribir el nombre indicado y solicitar autorización. Esperar aprobación e iniciar sesión. Escribir un nombre no concede acceso por sí solo. Una reinstalación crea una solicitud nueva: el administrador puede elegir una mesa existente para conservar sus protocolos.

## Alcance de la protección

Las APK antiguas dejan de consultar las APIs operativas al activar el perfil protegido. La clave del capturador solo permite subir capturas y consultar id/clientCaptureId/status de una estación; no permite leer imágenes ni administrar equipos. No se habilitaron rutas operativas públicas para conservar clientes antiguos.

La protección identifica instalaciones autorizadas; no limita su ubicación por IP. No borra archivos ya descargados ni privatiza enlaces existentes del bucket. Esos límites ya fueron comunicados al propietario.

El cambio global por defecto fue rechazado por revisión automática por su impacto en clientes antiguos. Se preparó una alternativa explícita: actualizar los clientes y activar el perfil protegido al realizar el corte. Para retirar el corte, quitar el perfil y establecer `--mobile.access.enforced=false`; eso vuelve a permitir las APK antiguas y requiere una decisión del administrador.

## Validación

APK release compilada; firma Android validada con apksigner y certificado habitual comprobado; versión, paquete y API de producción verificados. El bundle no contiene la API local `localhost:8082/api`. Pruebas de aislamiento de credenciales y sesión de la app aprobadas. No había un Android conectado para una prueba física.

Dashboard compilado en modo producción; comprobaciones del transporte administrativo verificaron el aislamiento de URLs externas y la conservación de credenciales explícitas. Backend: 42 pruebas seleccionadas, cero fallos y errores, incluyendo permisos del capturador y respuesta de estados sin URLs de evidencias. Capturador: compilación Release y pruebas HTTP locales aprobadas; su interfaz requiere comprobación en Windows.
