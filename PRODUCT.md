# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Los usuarios principales son agentes de monitoreo —tambien llamados monitores en el sistema— y supervisores. Trabajan por turnos y pueden compartir los mismos celulares operativos.

## Product Purpose

La aplicacion permite consultar y crear reportes pendientes, adjuntar evidencias, atender protocolos, revisar escaneos, registrar asistencia y gestionar casos de soporte. El trabajo debe quedar atribuido a la persona que realmente usa el dispositivo.

## Positioning

Une en un mismo flujo movil el trabajo operativo de monitoreo con evidencias provenientes del celular y de estaciones de PC, manteniendo trazabilidad de quien realiza cada accion.

## Operating Context

La aplicacion se usa durante turnos de vigilancia y monitoreo. Hay cambios de persona alrededor de las 6:00 a. m., 2:00 p. m. y 10:00 p. m.; varios usuarios pueden usar el mismo dispositivo a lo largo del dia. La velocidad de acceso importa, pero no debe sacrificarse la atribucion de acciones.

## Capabilities and Constraints

- El acceso comienza buscando y seleccionando el nombre del usuario.
- En el primer acceso, la persona crea una contraseña propia, repitiendola para evitar errores.
- La contraseña movil debe tener entre 8 y 72 bytes e incluir al menos una letra y un numero; se almacena como hash BCrypt solamente en el backend.
- En accesos posteriores, la persona ingresa con la contraseña que configuro; puede cambiarla desde la app confirmando la actual.
- A las 6:00, 14:00 y 22:00 (America/Bogota) se avisa el relevo; el cierre ocurre 30 minutos despues. Los envios que ya empezaron pueden terminar antes del cierre.
- Los borradores se comparten entre las personas autenticadas en el mismo celular, conservan el creador original y permiten ajustar el responsable al retomarlos.
- Fotos y videos de los borradores se guardan en almacenamiento persistente del dispositivo (IndexedDB en web); no se sincronizan entre celulares.
- Cada borrador utiliza un identificador de envio unico persistido en el backend, para recuperar el resultado al reenviar sin duplicar el reporte.
- Los roles confirmados para el movil son Monitor y Supervisor; Agente y Monitor representan el mismo trabajo operativo.
- Los formularios nuevos deben seleccionar automaticamente como monitor al usuario autenticado.
- Los requisitos de evidencias se consultan al backend por rol, con excepciones individuales. Monitor exige por defecto 2 fotos y 2 videos; Supervisor permite una foto o un video. Se vuelven a consultar antes del envio.
- El restablecimiento administrativo de contraseñas y las reglas desde el dashboard web son una fase posterior.
- La aplicacion ya tiene cambios en curso relacionados con evidencias y videos que deben conservarse.

## Brand Commitments

El producto se presenta como Innova Dashboard App / Innova Monitoring y conserva el logotipo existente. La dirección visual elegida para el acceso y el menú combina fondo blanco, texto oscuro, azul intenso y dorado sólido, evitando fondos crema dominantes y colores pastel. Las identidades usan la foto de perfil si existe y carga correctamente; en caso contrario, muestran iniciales.

## Evidence on Hand

- Logotipos e iconos en `assets/images/`.
- Flujos operativos existentes en `app/(drawer)/`.
- Usuarios y roles existentes en el backend Innova Monitoring.
- El backend ofrece acceso movil con contraseña y tokens limitados a consulta de reglas y creacion de reportes. Las APIs antiguas conservan su comportamiento de autenticacion anterior.

## Product Principles

- Toda accion operativa debe poder atribuirse a una persona real.
- Un dispositivo compartido nunca debe implicar una identidad compartida.
- El acceso frecuente debe ser rapido, claro y resistente a errores humanos.
- Las reglas por rol deben tener excepciones individuales auditables.
- La seguridad debe validarse en el servidor, no solo ocultarse en la interfaz.

## Accessibility & Inclusion

El flujo debe funcionar con una mano, admitir nombres largos, ofrecer objetivos tactiles amplios y no depender exclusivamente del color para comunicar seleccion, error o progreso.
