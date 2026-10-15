# Entrega final de control de celulares — 15 de octubre de 2026

## Estado final

El archivo principal del backend, `src/main/resources/application.properties`, contiene `mobile.access.enforced=true`. La activación ya no necesita un perfil especial ni una clave del capturador. El propietario pidió dejar los PCs fuera de esta intervención y realizar el corte de las APK antiguas.

No se abrieron excepciones públicas para subidas o consultas de evidencias. Otros clientes antiguos de las APIs operativas pueden quedar bloqueados; la adaptación de esos clientes se deja fuera del alcance solicitado. Las instrucciones previas que exigían actualizar primero el capturador quedan sustituidas por esta entrega.

## Archivos y ramas

APK: `builds/innova-monitoring-3.4.3-release.apk`, versión 3.4.3 / 30403, paquete y certificado habituales de Innova. API incluida: `https://innova-dashboard.com:443/api`.

SHA-256: `62bedadc8a836c0e1f38469de64f110ffa53a5f5463052693e7d384e06ba9152`.

App, backend y dashboard están guardados en `codex/controlled-mobile-access`. El propietario generará/desplegará el JAR y enviará la APK por WhatsApp. No se desplegó nada ni se eliminaron registros anteriores.

## Pasos del administrador

1. Antes de generar el JAR, comprobar la conexión MySQL de producción. El archivo principal conserva la URL localhost usada en las pruebas; no desplegar con la conexión equivocada ni subir la base local.
2. Generar y desplegar el JAR del backend actualizado. Con `mobile.access.enforced=true`, las APK antiguas dejan de consultar las APIs operativas protegidas.
3. Publicar también el dashboard actualizado con la URL de producción. Ingresar como administrador en `/mobile-control`; esa sesión se utiliza para administrar las autorizaciones.
4. Enviar la APK nueva a los cinco celulares de la sala. Pedirles los nombres acordados y aprobar cada solicitud desde el panel. Después cada operador inicia sesión con su usuario del turno.
5. Verificar el primer celular antes de continuar con los restantes. Conservar los registros viejos; su limpieza se deja para otra intervención.

## Pasos del operador

Instalar, abrir, escribir el nombre indicado y solicitar autorización. Esperar aprobación e iniciar sesión. Una APK nueva no da acceso automáticamente. Una reinstalación crea una solicitud nueva y el administrador puede seleccionar una mesa existente para conservar sus protocolos.

## Validación y límites

Pasaron 42 pruebas seleccionadas del backend después de activar la propiedad. La APK release fue compilada; su firma, certificado, versión, paquete y API de producción se verificaron. El dashboard adaptado compiló en producción y las comprobaciones de transporte administrativo pasaron. No se realizó una prueba física del APK en un Android.

La autorización controla instalaciones, no su ubicación por IP. El bloqueo del servidor no borra archivos ya descargados ni privatiza enlaces públicos existentes. Para desactivar deliberadamente la protección se puede establecer `mobile.access.enforced=false`; eso permitiría de nuevo las APK antiguas.
