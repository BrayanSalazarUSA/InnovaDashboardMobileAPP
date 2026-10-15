# Entrega de acceso controlado — 15 de octubre de 2026

## APK para compartir por WhatsApp

Archivo: `builds/innova-monitoring-3.4.3-release.apk`.
Versión: **3.4.3**, código Android **30403**. Paquete habitual de Innova.
API incluida: `https://innova-dashboard.com:443/api`.

Compilación Android release completada y certificado habitual verificado. El bundle no contiene la API local `localhost:8082/api`. No se hizo una prueba física: no había un Android conectado. Esta entrega no implica un despliegue del backend ni del dashboard.

SHA-256: `62bedadc8a836c0e1f38469de64f110ffa53a5f5463052693e7d384e06ba9152`.

## Pasos para cada celular

1. Instalar la APK nueva; el administrador decidirá si se reinstala desde cero.
2. Abrir, escribir el nombre indicado por el administrador y solicitar autorización.
3. Esperar a que el administrador autorice la solicitud en **Control de celulares**. Escribir un nombre no concede acceso.
4. Iniciar sesión con el usuario del turno.

Para reutilizar una mesa y conservar protocolos, el administrador elige esa mesa al aprobar la instalación nueva. Para crear cinco equipos nuevos puede darles nombres Mesa 1 a Mesa 5. No se borraron registros anteriores ni se fusionan automáticamente por nombre.

## Estado del corte

El propietario realizará el despliegue y la distribución. El corte de las APK antiguas está autorizado, incluso si eso obliga a registrar de nuevo los celulares oficiales. El backend necesita `mobile.access.enforced=true` al ejecutar el JAR para exigir autorización; `false` mantiene compatibles los clientes antiguos.

**Pendiente antes de activar:** el filtro abarca también el dashboard, el capturador de PCs y otras integraciones. El transporte administrativo del dashboard se adaptó para enviar su sesión también en producción y debe desplegarse junto con el backend. Se obtiene esa sesión ingresando en `/mobile-control`; las sesiones viejas del dashboard no la sustituyen. El capturador y los demás clientes sin esa autenticación seguirían bloqueados. No se deben eximir sus endpoints de forma pública, porque eso devolvería el acceso a las APK antiguas.

La revisión automática rechazó activar la protección global por defecto mientras esas conexiones no estuvieran adaptadas o su interrupción autorizada. No se cambió la configuración global del backend ni se desplegó nada real. Tampoco se activó una restricción de IP: la autorización controla instalaciones, no su ubicación.

La configuración MySQL actual del backend es local. Al preparar el JAR para el servidor, comprobar la configuración de base de datos del despliegue; no subir la copia local ni las cuentas ficticias de pruebas. Los cambios de esquema requieren revisar el respaldo y el mecanismo de actualización usado en ese servidor.
