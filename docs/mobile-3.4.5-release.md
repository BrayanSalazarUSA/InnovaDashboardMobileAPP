# Innova Monitoring Mobile 3.4.5

## Corrección

- Conserva la eliminación rápida del audio para los videos compatibles.
- Si un video exportado por una cámara no puede procesarse por la ruta rápida, usa el transformador oficial de Android y lo convierte a MP4 H.264 sin audio.
- Un error final ahora identifica el nombre del archivo que no pudo prepararse, para que el operador pueda reemplazar solamente ese video.
- Los errores técnicos de las dos rutas quedan en Logcat con la etiqueta `InnovaSilentVideo`.

## Prueba principal

En Mesa 4, crear un reporte de Wakefield con el mismo tipo de video que fallaba en 3.4.4. Confirmar que el reporte llega al backend y que el video guardado no contiene audio.
