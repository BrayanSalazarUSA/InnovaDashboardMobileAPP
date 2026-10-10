# APK 3.4.1 — 7 de octubre de 2026

Archivo: `builds/innova-monitoring-3.4.1-release.apk`. Paquete `com.vinixius99.pendingreportsmobile`, versionCode 30401. Conserva el backend de producción y la firma habitual de Innova.

## Cambios

- Corrige las filas de personas y el botón de iniciar turno en Android: estilos estáticos en las filas y un botón TouchableOpacity con estilos nativos directos, sin fondo ripple, para mantener la disposición y actualizar correctamente el color al habilitarse.
- Acceso con fondo blanco, texto oscuro, azul más intenso, dorado sólido y márgenes seguros para las barras del teléfono. El botón deshabilitado mantiene contraste y forma.
- Fotos de perfil compartidas en acceso, menú, reportes, detalle del reporte, selector de monitor y soporte. Si no hay foto o falla su descarga, aparecen las iniciales.
- Normaliza las rutas de fotos absolutas y del bucket; admite nombres largos y metadatos que pasan a otra línea.
- Conserva los cambios de autenticación, turnos, borradores y reglas de evidencias incluidos en 3.4.0.

## Validación

- Compilación release y firma verificadas; versión y paquete comprobados con las herramientas del SDK Android.
- APK instalado en emulador Android API 36.1. Lista y fotos revisadas visualmente, búsqueda y selección comprobadas. Acceso revisado con botón deshabilitado y habilitado, sin enviar credenciales. Lista y acceso comprobados con fuentes al 130 % después de abrir la app con esa configuración.
- Capturas en `docs/previews/3.4.1/`.
- Pasan `profile-avatar.cjs`, `mobile-resilience.cjs` y `mobile-evidence-rules.cjs`.
- Lint sin errores; persisten tres advertencias anteriores. TypeScript global conserva errores anteriores fuera de los componentes modificados.
- Las pantallas que requieren sesión no se probaron contra producción; la lógica compartida de foto, iniciales y recuperación ante error tiene pruebas automatizadas.

## Instalación

Instalar como actualización sobre la versión actual para conservar los borradores. En el celular, revisar el menú y los responsables de un reporte con la sesión propia.
