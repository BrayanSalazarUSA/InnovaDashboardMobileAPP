# Control de celulares: fase local

Fecha: 10 de octubre de 2026. Rama en los tres repositorios: `codex/controlled-mobile-access`.

## Respaldo de código

Antes de empezar se guardaron los cambios previos:

| Proyecto | Commit de respaldo |
| --- | --- |
| App móvil | `eb0eacc` |
| Backend | `f5dafcb` |
| Dashboard | `bd99009` |

El backup de MySQL lo realizó el propietario. Solo se modificó `db_innova` en localhost. Ninguna rama se publicó ni se hizo un despliegue.

## Flujo implementado

1. El operador instala, escribe el nombre indicado y solicita autorización.
2. La app conserva su credencial antes de enviar la solicitud. Un reintento utiliza la misma instalación.
3. El administrador autoriza desde **Control de celulares**. Puede crear una mesa oficial o elegir una existente.
4. Si elige una mesa existente, se reemplaza su instalación activa: la anterior pierde acceso y sus sesiones se revocan. La identidad de la mesa se conserva para los protocolos. Sus destinatarios se obtienen de las mesas oficiales activas, independientemente del usuario de turno; ya no dependen del antiguo usuario compartido con ID 12.
5. El operador entra con su usuario de turno. La sesión pertenece a esa instalación; no se acepta un usuario o rol escrito arbitrariamente en las cabeceras.
6. El administrador puede bloquear el equipo y configurar mínimos de fotos, videos y total por persona. La regla individual tiene prioridad sobre la del rol y se valida también al enviar al servidor.

La app consulta la autorización cada 10 segundos mientras está activa. Un bloqueo tapa la interfaz y mantiene el formulario montado para preservar el borrador. El backend comprueba la autorización en cada solicitud. Los registros antiguos permanecen disponibles para importación manual; no se fusionan por coincidencia del nombre ni se borran.

## Abrir el entorno de pruebas

Backend, desde `BackendInnovamonitoring`:

```sh
./mvnw spring-boot:run -Dspring-boot.run.profiles=controlled-local -Dspring-boot.run.jvmArguments=-Dspring.devtools.restart.enabled=false
```

API: `http://localhost:8082/api`. El perfil bloquea los endpoints externos de WhatsApp, Jibble, correo, IA y cámaras. El canal de eventos requiere sesión administrativa en el modo controlado. El perfil rechaza una conexión MySQL remota, desactiva tareas programadas y notificaciones push, usa correo local deshabilitado y sustituye S3/MediaConvert. Los archivos nuevos se guardan bajo `java.io.tmpdir/innova-controlled-local-media`. Los archivos antiguos del bucket no se descargan; para probar escaneos se suben capturas ficticias locales. Los videos locales no pasan por conversión externa.

Dashboard, desde `FrontendDashboardInnova`:

```sh
npm run dev -- --mode controlled-local --host 127.0.0.1 --port 5174
```

Panel: `http://localhost:5174/mobile-control`. Su sesión administrativa permite también probar las otras vistas locales. Este transporte solo se instala en el modo `controlled-local` y no añade credenciales a servicios externos.

App, desde este repositorio:

```sh
EXPO_PUBLIC_CONTROLLED_LOCAL=true EXPO_PUBLIC_API_BASE_URL=http://localhost:8082/api npx expo start --web --port 8083
```

App web: `http://localhost:8083`. `.env.local` ya contiene estos valores y está fuera de Git. Para un Android en la misma red, usar la IP privada de este computador con el puerto 8082; localhost en el celular apunta al propio celular. Expo Go adapta localhost al host privado de Expo cuando puede determinarlo. No usar túneles ni fallback al servidor real para esta prueba.

`app.config.js` asigna nombre **Innova Pruebas Locales** y paquete `.controlledlocal` al prebuild local. No ejecutar `prebuild --clean` sobre el directorio Android existente: un APK de pruebas debe construirse en una copia aislada, con ese identificador, sin reemplazar la app instalada. Todavía no se generó ni se distribuyó un APK de esta funcionalidad.

## Cuentas y datos ficticios

Se crearon cuentas exclusivas en la copia local, sin cambiar contraseñas de los usuarios copiados:

- Administrador: `controlled-admin@local.invalid`.
- Monitor: `controlled-monitor@local.invalid`, nombre **Pruebas Local Monitor**.
- Contraseña local de ambas: `LocalPruebas2026!`.

Estas cuentas son fixtures de pruebas y no deben migrarse a producción. Las pruebas dejan equipos con prefijo **Pruebas Local**, capturas de estación **PRUEBAS-LOCAL** y reportes identificados como ficticios.

Para recrear las cuentas locales y repetir las pruebas, desde el backend:

```sh
./mvnw dependency:build-classpath -Dmdep.outputFile=/private/tmp/innova-backend-classpath
java --class-path "$(cat /private/tmp/innova-backend-classpath)" scripts/InnovaLocalSeed.java
python3 scripts/controlled_access_smoke.py
python3 scripts/controlled_media_smoke.py
node scripts/controlled_stomp_smoke.mjs
```

El script de siembra exige específicamente `jdbc:mysql://localhost:3306/db_innova?...`. Las pruebas HTTP tienen localhost fijo. Ejecutar primero la prueba de acceso, que configura el mínimo del monitor ficticio en una foto.

## Validación realizada

- Backend: 57 pruebas seleccionadas, cero fallos y cero errores. Cubren autorización, credencial incorrecta, sesión vinculada, suplantación de usuario/rol, permisos administrativos, reemplazo, versión desactualizada, bloqueo y compatibilidad con la función desactivada.
- HTTP/MySQL real local: aprobación y reintento sin duplicar equipo, regla individual, rechazo de cambios obsoletos, revocación de la instalación anterior y conservación de identidad.
- Archivos: subida local, lectura autenticada de foto/miniatura, rechazo sin sesión y creación de reporte con captura vinculada; repetir la clave no crea un segundo reporte.
- App: pruebas de aislamiento de credenciales, identidad persistente tras respuesta perdida, reglas de evidencias y conservación de borradores.
- Navegador: solicitud pendiente, avance automático tras aprobación, ingreso del monitor y formulario de requisitos individuales.
- Build del dashboard local completado. El chequeo TypeScript global de la app sigue reportando errores previos fuera de los archivos nuevos; no se presenta como una compilación global sin errores.

## Transición pendiente antes de producción

La protección está activa en el perfil local. `mobile.access.enforced` sigue desactivado por defecto para no bloquear a los usuarios reales al desplegar accidentalmente el backend. Esto no significa que producción ya esté protegida.

1. Probar en un Android real: actualización conservando datos, reinstalación, aprobación/reemplazo, modo sin red, borradores, fotos, videos y permisos.
2. Probar recordatorios y protocolos con notificaciones en un entorno separado. Aquí están apagados para no enviar alertas a los tokens copiados de producción.
3. Preparar la migración de esquema de producción y el acceso de integraciones existentes (dashboard con sus eventos WebSocket, capturador Windows y demás clientes). El filtro de esta fase exige autorización para las APIs operativas; activar globalmente antes de adaptar esas integraciones las bloquearía.
4. Importar manualmente el registro vigente de cada mesa y aprobar un equipo piloto antes de ampliar el despliegue. Los nombres duplicados no bastan para identificar el dispositivo físico.
5. Decidir la restricción de red. Aprobar un equipo controla **qué instalación** puede usar la app; exigir la red controla **desde dónde**. `mobile.access.office-addresses` admite direcciones exactas observadas por el backend y está vacío en local. Detrás de un proxy hay que configurar y verificar proxies confiables; no confiar en un `X-Forwarded-For` enviado por el cliente. No activar una IP pública sin verificar qué dirección ve realmente el servidor.
6. Revisar el piloto y luego habilitar la restricción por etapas. No eliminar registros históricos ni retirar todos los equipos simultáneamente.

Esta fase entrega una implementación local verificable y mantiene producción intacta. No sustituye la validación del APK y de las integraciones antes de su activación real.


## Reactivar una instalación bloqueada (15 de octubre)

En Equipos oficiales, un equipo bloqueado ahora tiene la acción **Reactivar**. El administrador selecciona la instalación revocada y confirma. La identidad, el nombre y los protocolos de la mesa se conservan. La app debe iniciar sesión nuevamente: las sesiones revocadas no recuperan validez. No se habilita un token Expo antiguo; el celular registra el suyo después de ingresar.

Para una reinstalación nueva se sigue usando **Autorizar o reemplazar** sobre su nueva solicitud y se selecciona la mesa existente. Reactivar no permite mover una instalación entre mesas ni reemplazar una instalación activa. Las acciones se registran en el historial y rechazan versiones obsoletas.

Validación adicional: pruebas del servicio/filtro y de la renovación de sesión; prueba HTTP local de bloqueo, reactivación, repetición segura, rechazo sin permisos y acceso con sesión nueva. Ejecutar desde el backend: `python3 scripts/controlled_reactivation_smoke.py` (deja su equipo ficticio bloqueado). El registro Brayan Browser no se desbloqueó automáticamente.

Para esta prueba se usan Innova en **8082** y el dashboard en **5174** (`controlled-local`). El 15 de octubre se verificó que el puerto 8080 estaba ocupado por el backend del proyecto Ronda. Comprobar el proyecto, no solo el código HTTP, antes de atribuir un rechazo de acceso a Innova. La app móvil tiene su URL de pruebas en `.env.local`; actualizar/reiniciar Expo tras cambiarla.

Desplegar el backend con `mobile.access.enforced=false` mantiene la compatibilidad y no corta las apps antiguas. Con `true` se rechazan sus llamadas operativas sin credencial de instalación/sesión válida; también se bloquean los equipos de la sala aún sin actualizar. La activación debe coordinarse con dashboard y capturador Windows, cuyos clientes antiguos tampoco envían la nueva autorización. El bloqueo del servidor no borra cachés/descargas del celular ni privatiza enlaces S3 previamente públicos. Antes de prometer “no podrán ver nada” hay que abordar también el acceso directo a archivos. No se cambió producción ni la privacidad del bucket en esta fase.
