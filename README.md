# Baby Shower de Lia Sheccid

Los archivos se publican juntos en la raíz del repositorio. No requieren compilación ni instalación.

## Actualizar la versión anterior

1. Extrae el ZIP. Sube los archivos directamente al nivel superior, incluidos los que comienzan con punto. Comprueba que index.html y admin.html estén juntos.
2. Sustituye los archivos de la versión anterior. Si las carpetas admin y assets pertenecen exclusivamente a esa versión, retíralas para que no se siga mostrando el panel anterior. Conserva cualquier archivo de otros proyectos.
3. Elige tu alojamiento. En Vercel usa el preset Other y la raíz del repositorio, sin comando de compilación y con los archivos estáticos en la raíz. En GitHub Pages selecciona Deploy from a branch, la rama de publicación y /(root).
4. Abre la URL HTTPS publicada. Los módulos de JavaScript necesitan un servidor web. Abrir index.html con doble clic no es una prueba válida.

## Accesos

| Uso | Dominio propio o Vercel | GitHub Pages |
| --- | --- | --- |
| Portada general | `https://tu-dominio.com/` | `https://usuario.github.io/repositorio/` |
| Panel | `https://tu-dominio.com/admin.html` | `https://usuario.github.io/repositorio/admin.html` |
| Invitación individual | `https://tu-dominio.com/#i=CODIGO` | `https://usuario.github.io/repositorio/#i=CODIGO` |

Son ejemplos. Abre admin.html desde el dominio que quieras compartir. Inicia sesión con la cuenta autorizada y su contraseña de Supabase Auth. Si el correo está pendiente, confírmalo primero. Configura el lugar, fecha, hora de Mérida, portada y música. Crea un invitado y copia su enlace completo desde el panel. La portada general no permite responder.

Cada código personal tiene 48 caracteres aleatorios hexadecimales. Quien tenga el enlace puede ver y cambiar esa respuesta. Si se comparte por error, regenera el enlace. Con el mismo dominio, ruta base y base de datos, los enlaces personales existentes siguen funcionando.

## Supabase

El proyecto actual ya está configurado. Esta actualización de rutas no requiere ejecutar SQL, crear usuarios ni migrar las respuestas. La configuración pública está en config.js. Nunca subas al repositorio una contraseña, una clave secreta o una clave de servicio.

Solo si cambias de proyecto, ejecuta supabase.sql en el editor SQL del nuevo proyecto, crea y verifica al usuario en Authentication, autoriza su UUID siguiendo el comentario final del SQL y actualiza la URL y clave publicable de config.js. El contenido del bucket de música y video es público.

## Comprobación tras publicar

Crea un invitado de prueba. Abre su enlace en una ventana privada, prueba el audio, confirma la asistencia, recarga y revisa los asistentes en el panel. Cambia la respuesta a negativa. Regenera el enlace y verifica que el anterior ya no acepte respuestas. Al terminar puedes retirar el registro de prueba.

## Regalo opcional

En el panel, abre Configuración → Regalo por transferencia. Agrega los 16 dígitos de la tarjeta VISA receptora, el mensaje y, si deseas, el titular y el banco. Activa la opción y guarda. Solo quienes tengan un enlace válido verán esos datos y podrán copiarlos. Cualquier persona con quien reenvíen un enlace válido también podrá consultar la sección. Usa una tarjeta habilitada para recibir transferencias y omite el CVV, la fecha de vencimiento y el NIP.

Esta versión agrega cinco campos de regalo a la configuración del evento. En el proyecto de Lía la migración ya está aplicada. Para otro proyecto, ejecuta el SQL incluido siguiendo las instrucciones de instalación.

La invitación abre en una portada con sobre. La música intenta comenzar al cargar el enlace. Si el navegador bloquea la reproducción automática con sonido, se reintenta al tocar «Abrir invitación».

## Orden de las secciones

En **Configuración → Orden de la invitación**, mueve las secciones con **Subir** o **Bajar** y guarda. El orden inicial pone **Un detalle para Lía** inmediatamente antes de **Confirmación de asistencia**. El sobre se conserva como entrada y las secciones ocultas mantienen su posición configurada.

La actualización usa el campo `section_order`. Ejecuta el archivo SQL incluido si instalas la invitación en otro proyecto.


## Regalo por invitación

En **Control de invitados**, crea o edita la invitación y ajusta **Mostrar «Regalo por transferencia»**. El cambio corresponde solo al enlace guardado. Los enlaces existentes incluyen el regalo si está activo en la configuración general, salvo los que marques para ocultarlo. Un enlace que lo oculta no recibe el número de tarjeta ni otros datos de transferencia. Si desactivas el regalo en la configuración general se oculta en todos los enlaces.

Esta actualización agrega el campo `gift_visible` a la tabla de invitados. En el proyecto de Lía la migración ya está aplicada. Para otro proyecto, ejecuta el SQL incluido.


## Tercera pista de música

En **Configuración → Música y video → Música de fondo**, elige **Audio 3 · I'm sorry mom** y guarda. La pista se incluye como `musica-3.m4a` en la raíz. El video de la invitación conserva su ajuste independiente.

## Control de gastos

En el panel, abre **Gastos** para consultar totales, abonos y saldos en MXN. Usa **Nuevo gasto** para registrar un concepto y **Agregar abono** para un pago. Puedes consultar el historial debajo de cada gasto. Los gastos y pagos están protegidos con las mismas cuentas autorizadas del panel. El ZIP incluye el esquema y no incluye datos financieros ni credenciales.

Los gastos se muestran agrupados por categoría con sus subtotales de total, pagado y saldo. En **Gastos → Nuevo gasto** o **Editar gasto**, elige una categoría o selecciona **Nueva categoría** para crear otra. Pulsa el encabezado de una categoría para expandirla o colapsarla. Los botones **Expandir categorías** y **Colapsar categorías** actúan sobre las categorías visibles.

Combina los filtros de estado, categoría y etiqueta. **Pendientes** incluye gastos con saldo que ya tienen abonos. Usa **Con abonos** o **Sin abonos** para distinguirlos. Cada categoría muestra el subtotal del listado filtrado. Las cifras superiores siguen mostrando todo el evento.

En un gasto o abono, elige una etiqueta existente o selecciona **Crear nueva etiqueta** y escribe su nombre. Al guardar, la etiqueta nueva queda disponible para otros gastos y abonos. Para modificar un pago existente, abre su historial y pulsa **Editar etiqueta**. Elige **Sin etiqueta** para quitarla del registro. El filtro de etiqueta muestra gastos que coinciden por su propia etiqueta o por la de alguno de sus pagos.

Para actualizar el proyecto existente, ejecuta **supabase-gastos-etiquetas.sql** en el editor SQL de Supabase antes de publicar esta versión. Conserva los gastos y abonos existentes. Si instalas desde cero, ejecuta primero **supabase.sql** y después **supabase-gastos-etiquetas.sql**. Finalmente, ejecuta **supabase-gastos-catalogo-etiquetas.sql** para habilitar el catálogo reutilizable. En proyectos que ya tienen las columnas de etiquetas, aplica solo la migración del catálogo.

## Grupos de invitados

Abre **Control de invitados → Administrar grupos** para crear o renombrar grupos. Cada invitación admite un grupo, que puedes escoger al crearla o editarla. El filtro por grupo muestra las invitaciones, los pases y las personas confirmadas del listado filtrado. El CSV incluye el grupo. Eliminar un grupo deja sus invitaciones en **Sin grupo** y conserva sus enlaces. Los grupos no aparecen en la invitación pública.

Marca casillas en la lista para mover a un grupo, dejar **Sin grupo** o eliminar varias invitaciones. La casilla del encabezado selecciona solo el listado visible; cambiar un filtro limpia la selección. **Limpiar selección** desmarca casillas. **Eliminar invitados** pide confirmación e invalida únicamente los enlaces eliminados.

**Copiar enlace** prepara un texto para compartir con el formato `Invitación Nombre: enlace`. Desde **Nuevo invitado** o **Editar invitado**, puedes guardar una **Etiqueta interna** y buscarla en la lista. La etiqueta no forma parte del nombre público ni del texto copiado.

En **Confirmaciones por grupo** se muestran las invitaciones y los pases asignados para cada estado. Las aceptadas también detallan los asistentes confirmados. **Total global** suma todos los grupos, incluido **Sin grupo**, independientemente de los filtros de la lista.
