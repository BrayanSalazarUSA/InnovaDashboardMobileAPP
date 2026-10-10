# APK 3.4.0 — 7 de octubre de 2026

Archivo: `builds/innova-monitoring-3.4.0-release.apk`. Paquete Android: `com.vinixius99.pendingreportsmobile`, versionCode 30400, Android mínimo 7.0 (API 24). Usa el backend de producción `https://innova-dashboard.com:443/api` y la firma habitual de Innova.

## Cambios

- Guarda en SecureStore el token móvil recibido al ingresar o crear contraseña. Las sesiones antiguas sin token vuelven al acceso, conservando borradores.
- Consulta requisitos de evidencia al abrir el formulario y antes del envío; envía Bearer y el ID del usuario de la sesión, incluso al cambiar el responsable de un borrador.
- Monitor: 2 fotos y 2 videos; Supervisor: una foto o un video, salvo configuración o excepción del backend. Los mensajes reflejan los mínimos de fotos, videos y total.
- Conserva borradores frente a fallos de conexión, requisitos cambiados y sesión inválida. Permite volver a ingresar tras guardar el trabajo.
- Renueva el token después de cambiar contraseña sin extender el cierre del turno. Si falla la renovación, confirma que la contraseña cambió y ofrece volver a ingresar.
- Incluye los cambios anteriores de perfil, relevo con gracia, evidencias persistentes y reenvío con UUID.

## Validación realizada

- Build release de Gradle exitoso; firma verificada con `apksigner` y coincide con la versión anterior.
- Metadata y contenido del APK comprobados: 3.4.0, backend de producción, API de reglas, token y mensaje corregido de contraseña.
- `node scripts/tests/mobile-resilience.cjs` y `node scripts/tests/mobile-evidence-rules.cjs` pasan.
- Lint: cero errores, tres advertencias existentes en otros componentes. La revisión global de TypeScript sigue reportando errores existentes en otros componentes; no reporta errores en los archivos de esta integración.
- Backend de producción: catálogo móvil responde 200; las consultas de reglas y administración sin sesión responden 401. No se crearon usuarios ni reportes para esta comprobación.

## Prueba en celular

Instalar como actualización sobre la versión existente. Evitar desinstalar o borrar datos para conservar los borradores locales.

1. Ingresar con la cuenta propia y comprobar el perfil.
2. Como Supervisor, enviar un reporte de prueba con una sola foto, y otro con un solo video. Como Monitor, comprobar que se requieren ambos tipos.
3. Guardar un borrador con evidencias, cerrar la app y continuar tras abrirla.
4. Cambiar contraseña e intentar con la contraseña actual incorrecta; después cambiarla correctamente y verificar que se puede seguir enviando.
5. Probar pérdida de conexión y reenvío del mismo borrador sin duplicar el reporte; validar el relevo con la guía `mobile-shifts-validation.md`.

Las pruebas automatizadas usan servicios simulados para los envíos. Queda por realizar la prueba real de acceso y envío en el celular contra producción.
