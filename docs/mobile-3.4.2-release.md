# Build 3.4.2 — 7 de octubre de 2026

- APK: `builds/innova-monitoring-3.4.2-release.apk`, versionCode 30402.
- Web: `builds/innova-web-3.4.2.zip`, con archivos estáticos exportados por Expo.
- Corrige el acceso a Diagnóstico desde web: la identidad del dispositivo usa AsyncStorage en el navegador y SecureStore en Android/iOS. Los tokens de notificaciones Expo se omiten en web.
- Diagnóstico conserva los datos que sí pudo leer si falla otra lectura; muestra un aviso y permite reintentar.
- Conserva los cambios visuales y de fotos de perfil de 3.4.1.

Pruebas: `node scripts/tests/diagnostics-storage.cjs` valida almacenamiento por plataforma, persistencia de identidad, omisión de push web, carga parcial y recuperación tras reintentar.

El APK usa la firma habitual y se instala como actualización. No desinstalar ni borrar datos para conservar los borradores. El build web se entrega para probar o publicar; no se desplegó automáticamente.
