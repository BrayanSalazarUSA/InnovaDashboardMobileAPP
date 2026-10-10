# Acceso, relevo y borradores del celular

Implementado el 6 de octubre de 2026. Requiere actualizar app y backend juntos.

## Comportamiento

- Cambiar contraseña desde el menú exige la contraseña actual y la confirmación de la nueva; no cambia el horario de vencimiento de la sesión.
- Horarios de Bogotá: aviso a las 6:00, 14:00 y 22:00; cierre 30 minutos después. Un inicio de sesión durante esos 30 minutos conserva el mismo límite. Un envío iniciado antes del vencimiento puede terminar; no se permiten nuevos envíos tras el límite.
- Antes de cerrar sesión se espera el guardado del formulario y las evidencias. Si el almacenamiento falla, se informa y se conserva la sesión para recuperar el trabajo.
- Los borradores pertenecen al dispositivo. Cualquier Monitor o Supervisor autenticado allí puede abrirlos. Conservan el creador original y la última persona que los continuó.
- Solo al retomar un borrador se permite cambiar el responsable. En reportes nuevos se utiliza el usuario actual y en edición de reportes enviados se conserva el responsable.
- Fotos y videos nativos se copian a documentos persistentes; en web se guardan como blobs en IndexedDB. Borrar los datos de la app o del navegador elimina este almacenamiento local. No hay sincronización entre celulares.
- Un borrador mantiene la misma clave de envío UUID. El backend guarda esa clave en una columna única de `pending_reports`, junto con el usuario que envía y el creador del borrador. Un reintento devuelve el reporte existente, incluso tras reiniciar el backend.
- Si falta vincular una captura del PC, el borrador queda disponible para completar ese mismo reporte. La clave se mantiene aunque otra persona continúe el envío.
- Las versiones anteriores pueden seguir enviando sin clave; solo la app actualizada utiliza la protección de reenvíos.

## Verificación automática

App: `node scripts/tests/mobile-resilience.cjs`.
Backend: `./mvnw -o -Dtest=MobileAuthServiceTest,MobilePendingSubmissionTest test`.

Cubre horarios exactos y gracia, guardados concurrentes, relevo, conservación del creador, copia persistente de fotos/videos, recarga web, almacenamiento lleno, recuperación del guardado, envío confirmado y datos locales dañados. En backend: contraseña actual incorrecta, confirmación distinta, reutilización de contraseña, reenvío tras respuesta perdida/reinicio y vinculación parcial.

## Prueba manual antes de distribuir APK

1. Cambiar contraseña con actual correcta; cerrar sesión e ingresar con la nueva. Repetir con actual incorrecta, nueva débil y confirmación diferente. No debe cambiar con datos inválidos.
2. Crear borrador con fotos y videos, esperar “Borrador guardado”, cerrar la app, reiniciarla y comprobar que se pueden ver y enviar.
3. Crear borrador como A, cerrar sesión, ingresar como B y continuarlo. Cambiar responsable solo en ese borrador. Comprobar creador A y usuario de envío B.
4. Cortar la conexión mientras se envía. Restaurarla y reenviar el mismo borrador; comprobar un solo reporte y un solo conjunto de evidencias locales.
5. Probar 13:59, 14:00, 14:20 y 14:30 con un reloj controlado en un entorno de pruebas. Debe avisar a las 14:00, cerrar a las 14:30 y conservar el trabajo. Repetir al volver de segundo plano.
6. Simular falta de espacio: debe indicar que no se guardó y no borrar el borrador anterior. Liberar espacio y reintentar.

## Alcance

No se implementa recuperación de contraseña olvidada ni restablecimiento administrativo. La protección de creación por UUID cubre los reportes nuevos provenientes de borradores; las adiciones de evidencia a reportes ya enviados usan el flujo de edición existente.
