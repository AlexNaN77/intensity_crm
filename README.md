# Intensity CRM

## Avisos y Visitas · 22 de diciembre de 2026

- **Pestaña nueva «Avisos»** (`js/avisos.js`, `css/avisos.css`). Cuando una talla está agotada, la tienda ofrece «Avísame». Aquí se ve quién espera cada talla y cuáles piden más. Al capturar piezas en Drops, esas personas suben a la primera lista con su mensaje de WhatsApp ya escrito.
- **Pestaña nueva «Visitas»** (`js/visitas.js`, `css/visitas.css`). Cuánta gente entra por día, hasta dónde llega (prenda, carrito, pedido), de dónde viene y qué prendas ve más.
- **Privacidad:** no se usan cookies de terceros ni se guarda la dirección IP. Cada persona cuenta una vez al día con un número al azar. El teléfono de «Avísame» se borra solo 30 días después de avisar, o al año si nunca llegó la talla.
- **Copiar enlace:** cada prenda en Drops tiene un botón que copia su página, `https://intensitywear.store/prenda/NÚMERO/`.
- **Enlaces directos:** `/intensity_crm/#avisos` y `/intensity_crm/#visitas`.
- **Datos:** `sql/04-avisos-visitas.sql`, ya instalado. Solo agrega tres tablas y tres funciones; no cambia productos, códigos, pedidos ni outfits, y se puede correr varias veces. Mientras no esté instalado, las dos pestañas lo dicen y la tienda no enseña «Avísame». `sql/04-avisos-visitas-deshacer.sql` lo quita.
- `js/recortes.js` carga una sola vez las siluetas de la tienda para Outfits, Avisos y Visitas.

## Outfits para compartir · 22 de diciembre de 2026

- **Pestaña nueva «Outfits»** (`js/outfits.js`, `css/outfits.css`). Se cuelgan las prendas en el taller, se les pone nombre y sale el enlace `https://intensitywear.store/fit/ENLACE`. Quien lo abre ve el outfit colgado en 3D, lo guarda, le cambia prendas o lo agrega a su carrito.
- **Al publicar** se abre «Compartir»: imagen lista para historias, texto editable, WhatsApp y copiar enlace. El enlace pegado en WhatsApp muestra la imagen del outfit (la arma la tienda en `/fit/imagen.php`).
- **Ideas con lo que más tienes:** juntan prendas que combinan y de las que quedan más piezas. «Otras ideas» propone otras cuatro.
- **Cómo empieza el texto:** «Del día» (Mi gente, ahí les va el outfit del día), «Nuevo» o «Para regalar». Cambia solo la primera frase y respeta lo que ya se haya escrito a mano.
- **Enlaces directos:** `/intensity_crm/#outfits` y `/intensity_crm/#codigos` abren esa pestaña; si no hay sesión, se abre al entrar.
- **Recorrido para el dueño:** `https://intensitywear.store/recorrido/` enseña lo nuevo de la tienda y de estas dos pestañas, con datos de ejemplo.
- **Resultados por outfit:** cuántas personas lo abrieron, lo guardaron y lo pasaron al carrito, sus pedidos y lo vendido en pedidos confirmados. Solo cuenta las prendas de ese outfit.
- **Código de descuento opcional:** se aplica solo cuando alguien agrega el outfit al carrito.
- **Reglas:** el enlace ya no cambia después de publicar; un outfit con pedidos se pausa, no se borra; si una prenda se agota, el outfit sale sin ella y aquí aparece el aviso.
- **Datos:** `sql/03-outfits.sql`, ya instalado y se puede correr varias veces. Solo agrega tablas; no cambia productos, códigos ni pedidos. `sql/03-outfits-deshacer.sql` lo quita.
- **3D:** `js/perchero-3d.js` es una copia del motor de la tienda (`js/23-perchero-3d.js`), en WebGL2 y sin librerías. Baja hasta que se abre el taller. Sin WebGL2 se ven las prendas fijas. Los recortes se piden a `intensitywear.store/images/prendas/`; una prenda sin recorte cuelga como foto impresa.
- **Verificado en local:** 49 pruebas de SQL y 33 del CRM con datos de prueba, en 320, 390, 439 y 1440 px. No se probó con la sesión real de Alejandro ni en un celular físico.

## Códigos de influencers y pedidos de la tienda · 22 de diciembre de 2026

- **Pestaña nueva «Códigos»** (`js/codigos.js`, `css/codigos.css`): crear, editar, pausar y borrar códigos, copiar el código o el enlace `https://intensitywear.store/?codigo=CODIGO`, y ver canjes, ventas confirmadas y total vendido. Un código con pedidos ya no se borra, solo se pausa. «Aplica en» decide si el descuento cuenta en todas las prendas, solo en las que no tienen rebaja o solo en las rebajadas (las que tienen precio anterior mayor al actual). La compra mínima se mide sobre esas mismas prendas.
- **Pedidos de la tienda** en la misma pestaña, con «Confirmar» y «Cancelar». Un pedido sin confirmar aparta su canje 48 horas.
- **Confirmar un pedido no registra la venta ni mueve inventario.** Las ventas siguen en `intensity_crm_v1`, sin cambios ni migración.
- **Base de datos** (`sql/`): `01-codigos.sql` ya está instalado en Supabase y se puede correr varias veces. `99-deshacer.sql` quita todo, incluidos códigos y pedidos. `02-permisos.sql` también está instalado: solo la cuenta de Alejandro edita productos, drops, tipos, configuración y fotos. Se revierte con `02-permisos-deshacer.sql`. Si algún día entra otra persona al CRM, su cuenta se agrega en `es_admin_intensity()`. `propuesta-ocultar-costo.sql` es una propuesta, **no está aplicada**.
- Solo administra la cuenta indicada en `es_admin_intensity()`. Los visitantes solo pueden ejecutar `cotizar` y `crear_pedido`, que toman los precios de la base y nunca del navegador.
- **Verificado con datos de prueba en un Postgres local:** 137 pruebas de SQL, 36 de la tienda y 35 del CRM en 375, 768 y 1440 px. No se probó con la sesión real de Alejandro.
- **Publicado** el 22 de diciembre de 2026 en https://alexnan77.github.io/intensity_crm/.

## Corrección actual · artworks sin recortes

- Corregido el recorte real señalado por el usuario en móvil: la regla heredada `.bs-card .bs-art { translate: 0 -50%; }` seguía activa aunque el nuevo CSS anulase `transform`. Se anula `translate` solo en los artworks de las cinco tarjetas Studio.
- Ajustados tamaños y posiciones de camiseta, telas, cajas y perchero para conservar completos sus objetos visibles. Los sobres vuelven a mostrarse en móvil y tableta en una fila propia, sin invadir los datos.
- Sin cambios en «ASÍ VAMOS. Hasta hoy.», imágenes originales, textos, lógica, metas, autenticación o datos. Cambios funcionales de esta corrección: ninguno; CSS de encaje y pruebas únicamente.
- **Verificado:** capturas reales de los componentes en móvil (390 px) y escritorio (1280 px), con los cinco artworks completos y **40 comprobaciones correctas** en cada anchura. Las 15 comprobaciones nuevas verifican carga, ausencia del desplazamiento heredado y límites del contenido opaco de cada PNG, no solo los bordes de la tarjeta. Las revisiones visuales anteriores no habían detectado este recorte: esta comprobación específica las sustituye respecto al artwork.
- Entrada de aplicación: `/` o `/index.html` → Resumen. Laboratorio: `/tests/studio.html`, con datos ficticios y sin sesión autenticada. No se ha verificado el dispositivo físico del usuario.
- Servicios, modelos y endpoints: los documentados debajo, sin cambios. **No desplegado**; siguiente paso: revisión del usuario en la vista previa actualizada. No hay funcionalidades nuevas pendientes de esta corrección; siguen pendientes la validación con sesión habitual y una publicación solicitada.

## Estado actual · Studio / indicadores y metas

**Esta sección prevalece sobre las descripciones históricas de los indicadores y metas.** Objetivo: una dirección de arte editorial muy cuidada y funcional, con Awwwards como referencia visual, sin afirmar premios o certificaciones.

### Completado

- Rediseñados **En venta, Margen, Inventario, Stock crítico y Pedidos por cerrar**, con las ilustraciones originales, cifras protagonistas, paleta oliva/salvia/kraft/terracota, numeración y microinteracciones.
- Desplegables de margen e inventario con fórmula, significado e importes completos. Acciones conectadas a catálogo, ventas, reposición y contactos activos/fríos.
- **Metas** rediseñadas en Resumen y en su pestaña: reglas de progreso segmentadas, acumulado/objetivo/pendiente, contadores, filtros accesibles y acciones de crear, editar, sumar y borrar mediante los formularios existentes.
- Progreso visual acotado a 0–100%; no se marca cumplida una meta que aún no alcanza su objetivo por efecto del redondeo. Ganancias vinculadas conservadas, sin suma manual en esas tarjetas.
- Importes largos de metas en su propia fila: completos, sin partir cifras ni depender de abreviaturas. Estados vacíos accionables y respeto de movimiento reducido.
- Conservados el diseño de los hoodies, calendario, cabecera, navegación y Qué reponer. No se ha cambiado la autenticación, persistencia o integración remota.

### Verificación y límites

- 25 comprobaciones de módulos y 19 de integración aislada de las funciones reales de metas. Las escrituras de prueba se interceptan en memoria, nunca en la cuenta.
- Revisión visual de los componentes reales en escritorio y móvil, incluyendo metas cumplidas. Estrés de cifras grandes con desplegables abiertos en móvil y metas con importes largos en ambas anchuras; 26 comprobaciones en el estado de estrés.
- Sin sesión autenticada ni pruebas CRUD contra producción. No se certifican FPS, seguridad o accesibilidad completa. Los resultados y límites detallados están en [`docs/studio-indicadores-metas.md`](docs/studio-indicadores-metas.md).

### Entradas actuales, servicios y siguientes pasos

- Aplicación: `/` o `/index.html` → **Resumen / Metas**, sin nuevos parámetros.
- Laboratorios aislados con datos ficticios: `/tests/studio.html`, `/tests/studio-goals.html`; admiten `?state=normal|empty|negative|large|done`. Entradas fijas: `/tests/studio-large.html`, `/tests/studio-goals-large.html`, `/tests/studio-empty.html`. Pruebas funcionales: `/tests/studio-integration.html`. No son rutas para gestionar datos reales.
- Almacenamiento existente `intensity_crm_v1`: `inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops`, `page`. Metas: `id`, `name`, `type`, `desc`, `target`, `current`, `linkSales`, `photo`, `createdAt`. Sin tablas ni servicios nuevos.
- API existente, sin cambios: `https://rgqgztvnvovjedpxwzks.supabase.co`, `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas `products`, `garment_types`, `drops`, `page_config`; bucket `product-photos`.
- **URL pública de esta revisión: no desplegada.** Pendiente: valoración del usuario con su sesión habitual y publicación cuando se solicite. Los textos funcionales nuevos y el diseño son una propuesta implementada, no una aprobación posterior del usuario.

## Importación a este proyecto · 6 de septiembre de 2026

- **Objetivo:** continuar trabajando en el CRM existente de Intensity, conservando su diseño, textos y lógica.
- **Completado:** importados el HTML original, 9 hojas CSS, 8 módulos JavaScript, 3 documentos en `docs/` y 7 imágenes en las rutas esperadas de `images/`. No se ha modificado el código de la aplicación ni añadido integraciones.
- **Entrada actual:** `/` o `/index.html`, sin parámetros nuevos. La pantalla inicial es el acceso existente; los módulos del panel incluyen ventas, inventario, contactos, calendario, indicadores y reposición.
- **Verificación de esta importación:** arranque de `index.html` y captura visual de la pantalla de acceso en escritorio y móvil. Sin errores de consola registrados; únicamente aviso del navegador sobre `autocomplete` del campo de contraseña. No se ha iniciado sesión ni probado CRUD remoto.
- **Datos y servicios existentes, sin cambios:** almacenamiento local `intensity_crm_v1` (`inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops`, `page`); Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, endpoints `/auth/v1/`, `/rest/v1/`, `/storage/v1/`, tablas `products`, `garment_types`, `drops`, `page_config` y bucket `product-photos`. No se han migrado datos, creado tablas de la plataforma ni realizado escrituras remotas.
- **URL pública de esta importación:** no desplegada.
- **No incluido / pendiente:** las páginas `tests/` y otras rutas históricas citadas más abajo no se adjuntaron y no están disponibles en esta copia. Las verificaciones históricas del README no equivalen a pruebas realizadas en esta importación. Pendiente comprobar el panel con una sesión del usuario.
- **Próximo paso:** abrir la vista previa, acceder con la cuenta habitual y señalar el primer cambio que se desea trabajar. No se ha rediseñado ni alterado la autenticación.


## Guía de copy · referencia aprobada por el usuario

**Aplicar también a cejillas, títulos, pies de sección, estados vacíos y desplegables.** «Se siente IA» expresa una preferencia de tono, no una detección técnica del origen del texto. El usuario confirmó que las correcciones anteriores quedaron bien. No volver a introducir los textos descartados ni reescribir las versiones aprobadas sin que lo pida.

### Registro de textos señalados por el usuario

| Texto que le sonó a IA | Sustitución | Estado |
| --- | --- | --- |
| Cada día cuenta. Hoy también lleva tu firma. | Cada día cuenta. Hoy también. | Propuesta por el usuario y aprobada |
| Detrás de cada pieza, un negocio que construyes. | Cada venta cuenta, eh. Todo va sumando. | Aprobada |
| DE TU MARCA. A tu futuro. | ASÍ VAMOS. Hasta hoy. | Aprobada |
| INTENSITY / PIEZAS CON PROPÓSITO | INTENSITY COMMUNITY | Aprobada |
| Tus números, sin abreviar. | El desglose. | Aprobada |
| NO ES SOLO VENDER. Es dejar huella. | Tus ventas. Día a día. | Aplicada en esta revisión; pendiente de valoración |

Ajustes relacionados ya realizados en el mismo bloque:

| Antes | Después |
| --- | --- |
| Sin ventas todavía. Todo empieza con una pieza. | Todavía no hay ventas. |
| La ganancia que tus piezas han dejado. | Ganancia acumulada de tus ventas. |
| Cada día cuenta. Este espacio es tuyo. (texto HTML inicial) | Cada día cuenta. Hoy también. |

La cejilla `INTENSITY — SALES JOURNAL` se cambió previamente a `INTENSITY — RESUMEN DE VENTAS` por petición de idioma/nombre, **no** porque el usuario la señalara como texto IA. No confundir ambos motivos.

### Criterio para futuras correcciones

- Frases cortas, concretas y cercanas; naturales al decirlas en voz alta.
- Preferir quitar el añadido forzado antes que inventar otro eslogan. Ejemplo principal: quitar «lleva tu firma», no sustituirlo por otra metáfora.
- Evitar solemnidad, motivación de relleno, promesas de futuro, «dejar huella», «con propósito» y la fórmula «no es solo X, es Y» cuando no aportan información.
- No convertir este criterio en prohibiciones mecánicas: «Cada venta cuenta» y «Todo va sumando» son referencias explícitamente aprobadas. El contexto y el gusto del usuario mandan.
- Natural no significa meter jerga, bromas, emojis o «eh» en todas partes. No imitar las risas del chat dentro de la interfaz.
- Mantener el significado, las etiquetas financieras, las cifras, los avisos útiles y las acciones claras. No inventar ventas, crecimiento o urgencia para animar el texto.
- Cambiar únicamente los textos señalados y, si lo pide, otras cejillas de esa sección con el mismo problema. No hacer una reescritura global ni cambiar textos ya aprobados.
- Conservar HTML de énfasis y saltos de línea cuando sigan funcionando. **No modificar diseño, tipografía, ilustraciones, animaciones, botones ni lógica como parte de una revisión de copy.** La pila de hoodies y su tratamiento visual están expresamente elogiados y deben preservarse.
- Registrar cada nuevo antes/después aquí. Distinguir una sustitución propuesta por el asistente de una aprobada después por el usuario.

### Prompt reutilizable

```text
Estos textos me suenan a IA: [pega las frases o señala la sección].

Corrígelos directamente con el tono que ya aprobamos en el README: breve, natural, cercano y sin eslóganes grandilocuentes. Quita lo que sobra antes de inventar otra frase. Nada de «dejar huella», «llevar tu firma», «con propósito», promesas de futuro o «no es solo X, es Y». Tampoco fuerces jerga ni bromas.

Referencia del tono:
- «Cada día cuenta. Hoy también.»
- «Cada venta cuenta, eh. Todo va sumando.»
- «ASÍ VAMOS. Hasta hoy.»
- «INTENSITY COMMUNITY»
- «El desglose.»

Aplica el mismo criterio a las otras cejillas de la sección que te señale. Conserva el significado y toda información útil. No cambies los textos ya aprobados ni el diseño, las ilustraciones —especialmente los hoodies—, las animaciones, los datos o el funcionamiento.

No me des diez opciones: elige una buena versión y aplícala. Al terminar, enséñame el antes/después y anótalo en el README como referencia, sin marcarlo aprobado hasta que yo lo confirme.
```

### Alcance de esta revisión

- Completado: sustitución puntual del pie del calendario por «Tus ventas. Día a día.», registro de todos los ejemplos revisados y prompt reutilizable. No se ha hecho una revisión global de cejillas no identificadas.
- Verificación: laboratorio `tests/explore-day.html` finalizado y texto del pie comprobado visualmente en escritorio con el componente real y datos ficticios; sin superposición. Sin cambios de CSS, pruebas de sesión autenticada ni despliegue.
- Entrada: `/` o `/index.html` → Resumen → pie del calendario. Se mantienen los parámetros y rutas existentes; no hay rutas nuevas.
- Modelos y servicios sin cambios: `intensity_crm_v1` (`inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops`, `page`); Supabase `https://rgqgztvnvovjedpxwzks.supabase.co` (`/auth/v1/`, `/rest/v1/`, `/storage/v1/`), tablas `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos`. Sin nuevas APIs, migraciones ni escrituras remotas del agente.
- URL pública de esta revisión: **no desplegada**. Próximo paso: valorar la nueva frase y señalar otras cejillas concretas si se desea continuar.


## Copy natural y centrado del desplegable · preferencia del usuario

Este apartado prevalece sobre los textos históricos de la edición Balance.

### Preferencia de diseño confirmada

**El usuario ha elogiado expresamente el diseño, especialmente la presentación de la pila de hoodies.** Conservar esa ilustración, su encaje, escala, color y movimiento, así como la composición editorial que la acompaña. No reinterpretarla ni rediseñarla al revisar el copy.

**Tono preferido:** breve, cercano y natural. Evitar frases grandilocuentes o motivacionales genéricas («lleva tu firma», «piezas con propósito», promesas de futuro). No confundir un diseño elaborado con un lenguaje solemne.

### Cambios completados

- Saludo de mediodía y texto inicial: **«Cada día cuenta. Hoy también.»** El resto de las franjas horarias no se ha modificado.
- Nota junto al título del negocio: **«Cada venta cuenta, eh. Todo va sumando.»**
- Titular junto a las sudaderas: **«ASÍ VAMOS. Hasta hoy.»**
- Firma decorativa: **«INTENSITY COMMUNITY»**, sin eslogan añadido.
- Introducción del desplegable: **«El desglose.»**
- Estado vacío: **«Todavía no hay ventas.»** Estado positivo: **«Ganancia acumulada de tus ventas.»**
- Icono de «Leer el balance»: el carácter tipográfico se sustituye por un SVG con círculo y cruz centrados en las mismas coordenadas. Al abrir gira 45 grados sobre su centro. Se mantienen `details`/`summary`, el tamaño de 22 px, la interacción nativa y el respeto de movimiento reducido. Cambio CSS limitado al icono; ningún ajuste de la imagen de hoodies.

### Verificación, rutas y límites

- **31 comprobaciones correctas** en el laboratorio real del bloque, con datos ficticios: las 24 anteriores más cinco de copy y dos de centrado geométrico del icono abierto/cerrado. Verificación visual puntual adicional: escritorio cerrado y móvil abierto con cifras grandes; textos sin superposición, iconos centrados e importes dentro de la tarjeta. No equivale a una prueba de sesión autenticada ni datos de producción.
- Aplicación: `/` o `/index.html`, sin parámetros nuevos. Rutas de prueba existentes: `/tests/business-profit.html`, `/tests/business-profit-sales.html`, `/tests/business-profit-negative.html`, `/tests/business-profit-large.html`, con `?state=empty|sales|negative|large|zero` opcional. No se añaden rutas de usuario ni APIs.
- Archivos modificados: `index.html`, `js/sales-workshop.js`, `js/business-status.js`, `css/business-profit.css`, `tests/business-profit.js` y esta documentación. Solo textos y representación del icono; cálculos y lógica de ventas intactos.
- Modelos y almacenamiento sin cambios: `intensity_crm_v1` (`inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops`, `page`); Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, endpoints `/auth/v1/`, `/rest/v1/`, `/storage/v1/`, tablas `products`, `garment_types`, `drops`, `page_config` y bucket `product-photos`. Sin escrituras remotas del agente.
- URL pública de esta revisión: **no desplegada**. Pendientes: valoración del nuevo copy en la sesión habitual y publicación cuando el usuario la solicite. No se han revisado ni reescrito todos los textos del CRM.


## Estado del negocio · edición Balance

Estado actual de la cabecera de indicadores y la tarjeta de ganancia total; prevalece sobre su descripción histórica. Objetivo: una composición editorial con referencia de calidad visual Awwwards, no una certificación ni un premio obtenido.

### Funciones completadas y alcance

- Rediseñadas exclusivamente la cabecera `#business-heading` y la tarjeta `#bs-hero`: ficha en papel crema, tipografía de gran escala, manifiesto «De tu marca. A tu futuro.», sudaderas originales, ornamento circular y franja oscura con ventas, piezas y ganancia del mes. No se han rediseñado las otras cinco tarjetas ni el calendario, navegación o reposición. La tarjeta principal conserva su posición en la malla y determina la altura de las filas que ocupa.
- Una sola cifra visible de ganancia acumulada; la antigua copia de sombra queda oculta. Tamaño adaptable a la longitud del importe, formato abreviado original para grandes cantidades e importe completo disponible en el título y el desglose.
- «Leer el balance» utiliza `details`/`summary` nativos. Muestra ingresos totales, ganancia acumulada y ganancia del mes sin abreviar, junto con la explicación del cálculo. El desplegable conserva su estado al refrescar los datos.
- Estados diferenciados: sin ventas, ventas con ganancia cero, saldo positivo y saldo negativo. Las pérdidas se indican con signo, texto y color; el cero no simula actividad ni crecimiento.
- Cálculos de `metrics()` y fuentes de datos originales intactos; nuevos nodos únicamente para presentación. La ganancia es la suma del campo `profit` de las ventas, no un cálculo adicional de gastos del negocio. «Resumen en vivo» se conserva como nombre del bloque: no se ha añadido conexión de tiempo real, sondeo ni un indicador de sincronización remota.
- Movimiento CSS discreto de la imagen original, pausa mediante `data-motion-idle` del observador existente y respeto de movimiento reducido. Sin bucles JavaScript por fotograma, librerías nuevas, imágenes generadas o servicios externos adicionales.

### Archivos y entradas

- Aplicación: `/` o `/index.html`, sin parámetros nuevos; Resumen → Estado del negocio → Ganancia total.
- Implementación: `index.html`, `css/business-profit.css` y presentación de `js/business-status.js`. Se conserva `css/business-status.css` para el bento original y se reutiliza `images/profit-stack.png`.
- Laboratorio aislado: `/tests/business-profit.html` (vacío), `/tests/business-profit-sales.html` (ventas), `/tests/business-profit-negative.html` (pérdida) y `/tests/business-profit-large.html` (cifras grandes con desglose abierto). Admiten `?state=empty|sales|negative|large|zero` y comparten `tests/business-profit.js`.
- Las pruebas cargan el HTML y estilos reales del bloque, con registros expresamente ficticios en memoria. No ejecutan la autenticación ni el código principal del CRM, no escriben en almacenamiento y no llaman a APIs de datos.

### Verificación y límites

- **24 comprobaciones automatizadas superadas:** montaje, cero, ausencia de cifra duplicada, regresión del valor de inventario, apertura nativa, conservación del desplegable al refrescar, ganancias entre meses, filtro mensual, ventas y piezas, importes completos, estados positivo/negativo/cero con ventas, cifras grandes, ajuste del importe y métricas, botón de pedidos sin eventos duplicados, ausencia de desbordamiento horizontal, pausa de animación y legibilidad sin imagen.
- Antes de la saturación de los pods se verificaron visualmente el estado vacío en escritorio y móvil y el estado negativo en móvil. Las capturas adicionales de ventas positivas y cifras grandes no se completaron; se omiten expresamente por indicación del usuario. No se presentan como revisadas visualmente. Los casos de cifras grandes sí forman parte de las comprobaciones funcionales superadas.
- No se han probado esta revisión en una sesión autenticada, CRUD remoto, un teléfono físico, lector de pantalla ni FPS; no se afirma rendimiento medido ni obtención de un premio.
- Próximos pasos recomendados: valorar el diseño en la sesión habitual del usuario y revisar manualmente el desglose con sus importes y dispositivo. Retomar capturas adicionales solo si se solicitan y hay capacidad disponible.

### Datos, servicios y publicación

- Sin nuevos modelos, APIs o almacenamiento. Se conserva `intensity_crm_v1` y sus colecciones `inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops`, `page`.
- Servicio original: `https://rgqgztvnvovjedpxwzks.supabase.co`, endpoints `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos`. Sin migraciones ni escrituras remotas del agente.
- URL pública de esta revisión: **no desplegada**. Los cambios guardados no actualizan por sí solos ningún dominio publicado.


## Ajuste actual · Resumen de ventas y exploración de hoy

Este apartado prevalece sobre el historial para estos dos cambios.

- **Completado:** la cejilla del taller ahora dice `INTENSITY — RESUMEN DE VENTAS`, conservando composición, saludo y animaciones.
- **Corrección:** en una reproducción con el HTML/CSS reales y datos ficticios, «Explorar este día» abría el recibo, pero lo dejaba fuera de la ventana (top 826 px en una ventana de 600 px). Ahora el botón abre el detalle, le da foco y desplaza la vista respetando la cabecera y navegación adhesivas. Respeta movimiento reducido. Cerrar o Escape devuelve el foco al botón que lo abrió. No se cambia la apertura desde los días o barras.
- **Archivos de aplicación:** `index.html` (texto y `tabindex` del detalle), `js/sales-calendar.js` (revelado y retorno del foco). Sin cambios de CSS, servicios, autenticación, modelos ni datos.
- **Pruebas:** 14 comprobaciones correctas en `tests/explore-day.html`: hit-testing del enlace, apertura vacía/con ventas, visibilidad, foco, accesibilidad, cierre, Escape, segundo clic, selección del calendario, montaje idempotente y etiqueta. Detalle y nueva cejilla revisados visualmente en escritorio y móvil usando el documento y estilos reales sin ejecutar autenticación. Arranque de `index.html` sin errores JS observados; persiste el aviso original de `autocomplete` en contraseña. No se ha probado una sesión autenticada ni producción.
- **Entradas:** `/` o `/index.html`, sin parámetros nuevos. `/tests/explore-day.html` muestra el detalle y `/tests/explore-day-header.html` prepara la cabecera; cargan `tests/explore-day.js` y usan una venta explícitamente ficticia en memoria. No guardan datos ni ejecutan scripts de autenticación/CRM. Las demás pruebas históricas no están incluidas.
- **Modelos/almacenamiento:** originales intactos: estado local `intensity_crm_v1` y Supabase `https://rgqgztvnvovjedpxwzks.supabase.co` (`/auth/v1/`, `/rest/v1/`, `/storage/v1/`), tablas `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos`. Sin nuevos endpoints ni migraciones.
- **URL pública:** estos cambios no se han desplegado. Próximo paso: comprobar el flujo en la sesión habitual del usuario y publicar cuando proceda.


## Importación actual · 6 de septiembre de 2026

Este apartado prevalece sobre las referencias históricas de disponibilidad y pruebas que se conservan debajo.

- **Objetivo:** importar fielmente el CRM para continuar su desarrollo, sin rediseñar ni alterar lógica, autenticación o servicios existentes.
- **Completado:** 20 archivos de texto (HTML, README, ocho JS, siete CSS y tres documentos) y siete imágenes en las rutas utilizadas por el HTML. Los archivos de aplicación se conservan sin modificaciones.
- **Entrada disponible:** `/` o `/index.html`, sin parámetros nuevos; inicialmente muestra el acceso existente. Incluye los módulos originales de calendario, taller, navegación, indicadores y reposición.
- **Verificación de esta importación:** pantalla de acceso revisada visualmente en escritorio y móvil, sin cortes ni código visible. Arranque sin errores JavaScript observados; aviso de `autocomplete` en contraseña. No se ha iniciado sesión ni probado CRUD remoto o el panel autenticado.
- **No incluidos:** carpetas `tests/`, `_ref/` y `estudio-frontend/`, no facilitadas en esta entrega. Las pruebas y capturas históricas descritas debajo no se han ejecutado aquí.
- **Datos y almacenamiento conservados:** Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, rutas `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas originales `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos`. Estado local `intensity_crm_v1` con `inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops` y `page`. Sin migraciones ni escrituras remotas realizadas por el agente; importar los archivos no transfiere el almacenamiento local de otro dominio.
- **URL pública de esta copia:** no desplegada. No se han creado APIs, bases de datos ni servicios nuevos.
- **Siguiente paso:** indicar el primer cambio deseado y verificar el flujo autenticado con una sesión propia; aportar las carpetas de pruebas si se necesitan.


## Atelier de Alejandro · cabecera actual del calendario

Estado vigente; prevalece sobre las descripciones anteriores de «Cada día cuenta.» y sus cabeceras intermedias. Objetivo: una bienvenida editorial personalizada para el dueño de Intensity, con taller pixel art animado y el calendario de ventas intacto.

### Implementado

- Saludo a **Alejandro** y frase según siete franjas de la hora local del dispositivo: madrugada, amanecer, mañana, mediodía, tarde, atardecer y noche. El saludo se mantiene estable dentro de cada franja; no rota constantemente. El nombre responde a la petición del usuario, no se obtiene de una sesión autenticada.
- Taller original SVG estilo 16 bits: prendas colgadas, patrones, carretes, máquina de coser, mesa, monitor, cajas, planta, taza y gato. Ventana con siete paletas, sol/luna, luz de lámpara, sombras, reflejos y partículas discretas. Es ilustración, no meteorología real.
- Bucles CSS escalonados de aguja, rueda, tela, vapor, ropa, nubes, cursor, estrellas y gato. Conservado el pulido de la escena. Pausa manual, pausa fuera de pantalla o pestaña oculta y soporte de `prefers-reduced-motion`. Se reutiliza `clock()` del CRM; no hay otro intervalo ni bucle JavaScript por fotograma.
- Dos secretos reversibles: tocar el gato cambia su pose y muestra un saludo; tocar la máquina revela un corazón. Botones accesibles con foco y estado, mensajes mediante `role=status`. No escriben datos.
- **Último ajuste solicitado:** retirados del HTML y CSS el brushstroke, su animación, el sello circular y la numeración flotante. Recuperado el asterisco discreto y el 01 rojo del encabezado. Ajustados escala tipográfica, interlínea y altura: 340 px mínimos en escritorio y 422 px en móvil, con adaptación intermedia. No se añade un adorno para reemplazar el trazo retirado.
- Sigue habiendo un pequeño indicador de franja horaria junto al control de pausa; los cambios se limitan a la cabecera, no al calendario, métricas, autenticación o datos.

### Archivos, rutas y servicios

- Aplicación: `/` o `/index.html`, sin parámetros nuevos; Resumen → cabecera del calendario. Archivos del taller: `css/sales-workshop.css`, `js/sales-workshop.js`, SVG dentro de `#sales-workshop` en `index.html`, y llamada desde el reloj existente. `IntensityWorkshop.update(date)` y `periodForHour(hour)` permiten verificar el componente sin servicios.
- Laboratorio: `/tests/sales-workshop.html` (mediodía) y `/tests/sales-workshop-night.html` (noche). Selector de iluminación; parámetros opcionales `?hour=0..23`, `?egg=cat|heart` y `?state=sales|empty|detail|large`. Las demás rutas de prueba del calendario siguen disponibles.
- El laboratorio extrae el HTML y estilos reales y carga los módulos reales, sin ejecutar los scripts de autenticación/CRM. Fecha 18/09/2026 y ventas explícitamente ficticias, únicamente dentro de las pruebas. No lee ni modifica datos de usuarios.
- Almacenamiento nuevo: ninguno; preferencias de pausa y secretos viven solo en memoria. Se conservan los modelos y servicios originales: Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, `/auth/v1/`, `/rest/v1/`, `/storage/v1/`, tablas `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos` y clave local `intensity_crm_v1`.
- URL pública de esta revisión: **no desplegada**; no se han creado endpoints ni recursos externos.

### Verificación y pendientes

- 78 comprobaciones automatizadas correctas en el laboratorio: regresiones del calendario, franjas y medianoche, saludo estable, siete paletas, sol/luna, secretos, hit-testing real de los botones, avance efectivo de animación, pausa/reanudación, visibilidad y ausencia de elementos retirados.
- Capturas del componente real: escritorio diurno y móvil nocturno; saludo legible, sin brushstroke, sin desbordamiento ni colisiones observadas. Capturas: https://www.genspark.ai/api/files/s/9eXkt4Wn y https://www.genspark.ai/api/files/s/jpyZ3DIA . Las capturas muestran 77 comprobaciones porque la comprobación explícita de eliminación de adornos se añadió después, sin cambiar el diseño; la consola posterior confirma 78.
- Arranque de `index.html` sin errores JS; permanece el aviso anterior de `autocomplete` en contraseña. No se ha iniciado sesión ni verificado CRUD remoto, FPS en teléfono físico o lector de pantalla. No se afirma haber obtenido un premio de diseño.
- Próximo paso recomendado: valoración visual del usuario y prueba táctil en su dispositivo, manteniendo la dirección más limpia. La generación de imágenes, navegación histórica del calendario y nuevas funciones comerciales no forman parte de esta intervención.


## Calendario «Cada día cuenta.» · estado actual

Rediseño exclusivamente del calendario de ventas en **Resumen**. Este apartado prevalece sobre las descripciones históricas de su aspecto y sobre la lista anterior de carpetas ausentes.

- **Dirección de arte:** diario de ventas editorial; cabecera Anton + Instrument Serif, fecha monumental sobre hoja bermellón, trama de impresión, borde perforado, marcas de registro y pie de métricas en papel crema. Sin imágenes nuevas ni generación de assets.
- **Lectura de datos:** ingresos mensuales protagonistas; mejor día real; ingresos, piezas y registros de hoy; barras de ingreso por día y calendario real de siete columnas, de lunes a domingo. Fechas alineadas, quincenas, hoy y selección diferenciados; cantidades compactas en celdas y cantidades completas en nombre accesible, tooltip nativo y detalle. `k` significa miles; `M`, millones.
- **Detalle diario:** recibo expandible con producto, talla, canal, piezas, importe y utilidad. Botón de cierre, Escape, apertura mediante barras, teclado con flechas/Inicio/Fin y restauración del foco. El panel cerrado usa `inert` y `aria-hidden`; no deja controles invisibles enfocables. Días futuros sin ventas muestran «Por escribir» en lugar de una sacudida sin explicación.
- **Semántica corregida:** «ticket promedio» pasa a «Ingreso medio / pieza», conservando el cálculo original (importe dividido entre piezas). Ganancias negativas diferenciadas en el mes y en el detalle. Stock claramente etiquetado como disponible ahora, no como dato histórico del mes.
- **Movimiento:** entradas breves y respuestas de hover; se sustituye la flotación continua del calendario y el salto de cada letra. Respeta movimiento reducido. No hay animaciones nuevas por fotograma, servicios nuevos ni nuevas dependencias.
- **Archivos de aplicación:** `index.html` (solo el bloque del calendario), `css/sales-calendar.css` y `js/sales-calendar.js`. Se conserva el contrato `mount`/`refresh`/`openDay`/`close`, las fuentes de datos y `onSaleClick`. No se modifican Supabase, autenticación, escrituras, otros módulos ni datos reales.
- **Entrada:** `/` o `/index.html`, sin parámetros nuevos. Calendario en Resumen tras el acceso existente. Conserva el mes local actual; no se ha añadido navegación histórica.
- **Laboratorio sin backend:** `/tests/sales-calendar.html` (con ventas), `/tests/sales-calendar-empty.html` (vacío), `/tests/sales-calendar-detail.html` (detalle) y `/tests/sales-calendar-stress.html` (cifras largas). Todas admiten `?state=sales|empty|detail|large`. Extraen el HTML real del calendario y sus estilos del archivo principal; cargan el módulo real sin ejecutar scripts del CRM. Fecha fijada al 18/09/2026 y datos explícitamente ficticios solo en estas páginas. No cambian el reloj ni los datos de producción.
- **Verificación:** 37 comprobaciones automatizadas correctas: sumas, mejor día, selección, callbacks, cierre, teclado, refresco, negativos, escape de texto, meses de 28/29/30/31 días, alineación, idempotencia y ancho. Capturas del componente real en escritorio y móvil; estados vacío y con ventas comprobados, recibo y cifras largas revisados visualmente en móvil. Arranque de `index.html` sin errores JS; permanece el aviso original de `autocomplete` de contraseña.
- **Límites:** no se inició sesión, no se probó CRUD autenticado, ni se midieron FPS o dispositivo físico. El laboratorio no constituye una prueba de autorización ni una conexión con datos productivos. Las antiguas pruebas de cabecera no se han recibido; `tests/` ahora contiene únicamente las pruebas del calendario añadidas en esta revisión.
- **Datos/servicios sin cambios:** Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, rutas `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas `products`, `garment_types`, `drops`, `page_config` y bucket `product-photos`. Persistencia local `intensity_crm_v1`. El calendario solo lee registros de ventas (`id`, `date`, `total`, `profit`, `qty`, datos de producto) y el stock mediante getters existentes; no guarda nada.
- **URL pública:** esta revisión no está desplegada. Próximo paso: revisar la dirección visual con el usuario y comprobarla en una sesión autenticada y en su teléfono antes de publicar.

Más detalles de diseño y pruebas en `docs/calendario-ventas.md`.

## Importación de esta copia · 6 de septiembre de 2026

Este apartado prevalece sobre los estados históricos conservados debajo.

- Importados los 17 archivos de texto facilitados: HTML original, siete módulos JS, seis CSS, dos informes en `docs/` y README; incorporadas las siete imágenes en las rutas `images/` utilizadas por el HTML. Código y diseño sin modificaciones.
- Objetivo: continuar trabajando sobre el CRM de ropa existente (inventario, ventas, pedidos, metas, calendario, reposición e indicadores).
- Entrada: `/` o `/index.html`, sin parámetros. Pantalla de acceso verificada en escritorio y móvil; arranque sin errores JavaScript, con aviso de `autocomplete` en contraseña. No se ha iniciado sesión ni probado CRUD autenticado.
- No suministrados: `estudio-frontend/`, `tests/` y `_ref/`. Las pruebas históricas descritas abajo no forman parte de esta importación.
- Servicios y modelos originales conservados: Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, endpoints `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas `products`, `garment_types`, `drops`, `page_config`, bucket `product-photos`. Estado local `intensity_crm_v1` con `inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops` y `page`. No se han migrado datos ni realizado escrituras remotas.
- URL pública de esta copia: no desplegada. No se han creado APIs ni servicios nuevos.
- Próximos pasos: indicar los cambios deseados y aportar carpetas adicionales si se necesitan. Importar archivos no transfiere el almacenamiento local de otro dominio o navegador.


## Cintilla editorial «Field Index» · estado actual

- Sustituida la apariencia de botones redondeados por fichas editoriales: numeración decorativa 01–07 en Instrument Serif itálica, títulos Anton con más peso, esquina recortada, marcas de impresión y contadores como pequeños sellos inclinados. La ficha activa tiene papel crema ligeramente girado, acentos rojos y contador rojo. Todo se dibuja con HTML/CSS/SVG, sin imágenes nuevas ni generación de artwork.
- Estados de hover, selección, pulsación y foco conservados; movimiento breve y soporte de `prefers-reduced-motion`. Se mantienen las siete secciones, IDs, contadores, navegación por teclado y desplazamiento horizontal móvil. Numeración decorativa oculta a lectores de pantalla. La capa gráfica se recorta, pero no los textos ni el foco.
- Corregida la franja entre cabecera y navegación: `top: calc(var(--crm-header-height) - 1px)` en la regla sticky. El solape compensa el redondeo de altura existente sin alterar el reloj, las idle o la escena. Se conserva fondo opaco en la navegación.
- Diagnóstico reproducido en el documento real aislado: al forzar una altura fraccionaria, la versión anterior dejaba un hueco de 0,609 px. Tras la corrección, el hueco pasa a un solape de −0,391 px. No se modifica la altura de producción para realizar esta prueba.
- Verificación: pruebas de pestañas, teclado, contadores, cabecera y unión sticky sin fallos. Capturas de escritorio 1280×800 y móvil 390×844, tanto al inicio como desplazadas 240 px: sin solapamientos entre textos y sin franja de contenido filtrado en la unión. El contador 129 en las pruebas sigue siendo ficticio; no cambia el inventario real.
- Nueva ruta de prueba: `/tests/nav-scroll.html`, sin parámetros. Reutiliza `tests/header-preview.js` y el HTML/CSS reales; aplica scroll y altura fraccionaria solo al iframe aislado para inspección visual. `/tests/header-preview.html` sigue disponible para la vista inicial. No se cargan servicios backend en estas pruebas.
- Archivos de producción modificados: `index.html` (numeración), `css/crm-nav.css` (dirección visual) y una regla en `css/crm-header.css` (solape). La lógica de navegación y persistencia no se cambia en esta revisión.
- Entrada de producción: `/` o `/index.html`, sin nuevas rutas o parámetros. No desplegado; sin nueva URL pública. Supabase, sus endpoints, modelos y `localStorage` se conservan tal como se documenta más abajo.
- Pendiente y siguiente paso: evaluar la dirección artística y probar scroll táctil en el dispositivo del usuario; desplegar solo cuando se solicite. No se han validado CRUD autenticado, FPS o zoom en todos los navegadores. Los avisos conocidos de la prueba aislada siguen documentados debajo.

## Cintilla de navegación · primera versión (histórica)

- Rediseñadas únicamente las siete pestañas: Resumen, Drops, Ventas, Metas, Pedidos, Stats y Datos. Carril oscuro con borde fino, activo crema con icono/acento rojo, contadores integrados y estados de hover, pulsación y foco. La cabecera, sus idle, sprites y el resto del dashboard no se rediseñan.
- Siete iconos SVG inline, sin depender de Material Icons en esta cintilla; no hay nombres de iconos que puedan aparecer como texto si falla esa fuente. Se conserva Material Icons en el resto del proyecto.
- Contadores `c-inv`, `c-goals` y `c-ct` y sus fuentes de datos originales intactos. No se fija «129» en producción; sigue mostrándose el inventario real de cada sesión.
- Móvil: carril horizontal deslizable, próxima pestaña parcialmente visible como indicación de continuidad y selección desplazada a la vista cuando sea necesario. El desplazamiento horizontal se limita al carril. Botones de al menos 46 px de alto, sin reducir el área táctil para encajar siete etiquetas.
- Accesibilidad: tablist/tab/tabpanel, `aria-selected`, paneles vinculados con `aria-controls`/`aria-labelledby`, una pestaña tabulable, foco visible y flechas/Inicio/Fin. Teclado y ratón reutilizan el `switchTab` original. Movimiento reducido respetado en transiciones y desplazamientos; no se añade idle continua a la barra.
- Estilos extraídos a `css/crm-nav.css`, eliminando las reglas antiguas de las pestañas en el HTML para evitar conflictos. Nuevo `js/crm-nav.js`: sincroniza accesibilidad y visibilidad horizontal mediante `IntensityNav.sync(tab)`. Una llamada desde el `switchTab` existente, sin sustituir renderizadores ni añadir otra ruta de clic.
- Entrada: `/` y `/index.html`, sin nuevas rutas o parámetros de producción. Sin cambios de autenticación, modelos, datos, Supabase ni almacenamiento; endpoints y estructuras originales documentados abajo. Sin despliegue ni nueva URL pública.
- Pruebas: `/tests/header-preview.html`, `tests/header-preview.js` y nuevo `tests/nav-checks.js`. Se ejecuta el bloque real `switchTab` del HTML con renderizadores vacíos, sin ejecutar autenticación, lecturas/escrituras de almacenamiento o llamadas al backend. Comprueba las siete pestañas, teclado, selección programática, contadores de 0/129/12900, foco, tamaño táctil y acceso a Datos al final del carril. El «129» que se muestra en esta prueba es sintético, no inventario importado.
- Verificación actual: pruebas de navegación y regresión de cabecera sin fallos; capturas en escritorio 1280×800 y móvil 390×844 sin solapamientos ni nombres de iconos filtrados. Consola de la página principal sin errores JavaScript (permanece el aviso previo de `autocomplete` de contraseña). La prueba aislada conserva el aviso conocido de sandbox. No se ha probado CRUD autenticado ni certificado rendimiento en dispositivo real.
- Próximos pasos: revisión con los datos reales y gestos táctiles en el dispositivo del usuario; publicar cuando se solicite. No se añaden búsqueda global, atajos con teclas numéricas, nuevas pestañas ni nuevos servicios.

## Cabecera · idle coordinada y confirmación de productos (actual)

- CRM ligeramente desplazado hacia INTENSITY: separación de 8 px en escritorio, 7 px en tablet y 6 px en móvil. En móvil deja de repartirse a los extremos. Logo, divisor, alturas, reloj y resto del panel conservados.
- Idle compartida de 10 segundos: INTENSITY se eleva como máximo 0,65 px; las letras CRM, 1,1 px y 0,5 grados, con desfase de 90 ms. Movimiento de ida y vuelta suave, sin rebote ni sobrepaso; subrayado coordinado con variación de escala del 3 %.
- Al completar la ruta de éxito de `saveItem()` (crear o editar un producto), se emite `intensity:product-saved` sin datos personales. La cabecera responde con un acento conjunto de 1,15 segundos y un gesto del subrayado; no sustituye los mensajes de guardado. No se activa al pulsar Guardar, durante la carga, en la validación ni en el bloque de error. No se han añadido llamadas al backend ni cambiado la lógica de persistencia.
- El efecto no se acumula con guardados rápidos, se limpia al terminar/cancelarse y se omite si la pestaña está oculta o hay preferencia de movimiento reducido. Las idle también respetan esa preferencia. Sin temporizadores nuevos ni bucles JS por fotograma en producción.
- Cometa detrás de la luna: la capa SVG de la luna se pinta después del cometa, manteniendo su trayectoria y los demás sprites.
- Cambiados `index.html`, `css/crm-header.css`, `js/crm-header.js` y las pruebas en `tests/header-preview.js`. Entrada de producción `/` o `/index.html`, sin parámetros nuevos. No desplegado; sin nueva URL pública. Modelos, Supabase, endpoints y almacenamiento local originales permanecen sin cambios y se detallan abajo.
- Prueba aislada: `/tests/header-preview.html`. Comprueba espacios, idle coordinada y amplitud, evento simulado de producto guardado, ausencia de acumulación y limpieza por fin de animación, siete tramos, sprites y superposición real mediante hit-testing en el cruce lunar. La pose final de esta prueba queda congelada a las 22:00 con el cometa detrás de la luna para revisión visual; esto NO altera la hora ni la animación de producción.
- Verificación: comprobaciones de consola sin fallos; capturas del documento real aislado en móvil 390×844 y escritorio 1280×800, sin solapamientos. El evento visual se prueba de forma simulada, sin guardar productos reales ni acceder al backend; el cierre se ejercita también con un evento `animationend` simulado para compatibilidad con el capturador. El guardado autenticado de principio a fin sigue pendiente. Aviso conocido del sandbox de pruebas, sin cambios.
- Próximos pasos: comprobar la sutileza del movimiento y el efecto al guardar en una sesión real con datos de prueba; publicar solo cuando se solicite. No se certifican FPS. No se ha ampliado el efecto a ventas, contactos o metas.

## Cabecera original + idle y sprites · versión anterior

- Restaurados el texto **INTENSITY**, la línea divisoria junto al logo y los tamaños, espaciados y proporciones de la cabecera original, incluidas las reglas móviles. No hay desplegable; reloj, fecha y escena siguen siempre visibles.
- Conservada sin cambios la idle de las letras CRM (ciclo de 8 s, desfase de 160 ms) y la animación del subrayado rojo.
- Escena pixel art con más vida: nubes algo más móviles y reflejo con desplazamiento leve. Pequeñas visitas decorativas: un pájaro que cruza el cielo durante los tramos diurnos (ciclo de 22 s, con descanso) y una estrella fugaz ocasional durante noche/madrugada (27 s). Elementos SVG, sin imágenes nuevas ni peticiones externas. No son clima real ni eventos astronómicos.
- Todas las animaciones nuevas heredan la pausa al ocultar la pestaña y se desactivan con `prefers-reduced-motion`. Los visitantes quedan ocultos al reducir movimiento. Sin nuevos temporizadores o bucles JavaScript en producción.
- Archivos de producción cambiados: únicamente `index.html` y `css/crm-header.css`. Sin cambios de autenticación, datos, modelos ni almacenamiento; se mantienen Supabase y `localStorage` descritos debajo.
- Entrada: `/` o `/index.html`, sin parámetros nuevos. Prueba aislada existente: `/tests/header-preview.html`, actualizada en `tests/header-preview.js` para verificar el wordmark, divisor, proporciones originales, ausencia de solapamientos, reloj, tramos horarios y animaciones. No conecta con el backend ni modifica la pantalla de acceso real.
- Verificado: consola sin fallos de las comprobaciones; animaciones de pájaro/estrella probadas en su fase activa, reposo, tramo correspondiente y pausa. Capturas del documento real aislado: escritorio 1280×800 (cabecera 128 px) y móvil 390×844 (cabecera 176 px), ambas PASS y sin solapamientos. La idle de CRM sigue activa. Permanece el aviso del navegador sobre el sandbox del iframe de prueba, que no se usa como frontera de seguridad.
- No desplegado: no hay nueva URL pública. Pendientes: revisión en dispositivo real y uso autenticado; no se ha probado CRUD ni medido FPS. Siguiente paso recomendado: revisar el resultado antes de publicar. Los servicios, endpoints y estructuras originales siguen documentados en las secciones inferiores.

## Cabecera compacta · versión anterior (revertida en composición)

- Eliminado únicamente el wordmark independiente «INTENSITY» de la cabecera; logo original conservado. «CRM» queda a 14–16 px del logo, sin separador ni distribución a extremos en móvil. El título de la pantalla de acceso no cambia.
- Cabecera siempre abierta, **sin desplegable**. Se reducen alturas y espaciados; reloj, segundos, fecha y escena pixel art siguen visibles. Se conservan colores, tipografías, tramos horarios y las pestañas existentes.
- Idle de CRM: gesto escalonado de las tres letras cada 8 segundos, con larga pausa y un movimiento coordinado del subrayado rojo. Solo transformaciones CSS, sin bucles JS adicionales. Se pausa en segundo plano y se desactiva con `prefers-reduced-motion: reduce`.
- Cambios de producción limitados al marcado de CRM en `index.html` y a `css/crm-header.css`. `js/crm-header.js` conserva reloj y ajuste automático de altura sticky.
- Ruta del CRM: `/` o `/index.html`, sin nuevos parámetros. Sin modificaciones de modelos, almacenamiento, servicios, credenciales, autenticación ni datos. URLs y servicios existentes documentados abajo; esta actualización no se ha desplegado.
- Nueva prueba local: `/tests/header-preview.html` (script `tests/header-preview.js`). Carga el HTML real y sus CSS en un iframe del ancho real del navegador; retira scripts del CRM y la pantalla de acceso **solo de esa copia de prueba**, y ejecuta únicamente el módulo de cabecera. No carga Supabase ni lee/escribe almacenamiento. El resto del dashboard es marcado sin inicializar, no una sesión autenticada. No sustituye ni altera el control de acceso de producción.
- La prueba verifica agrupación logo/CRM, altura, ausencia de desbordamiento, offset sticky, siete tramos horarios, segundos, medianoche, callback del logo y pausa de la animación. Repite comprobaciones al cambiar el ancho; muestra diagnóstico y resultados en consola.
- Verificación actual: capturas de la cabecera en el documento real aislado a 1280×800 y 390×844; ambas con diagnóstico PASS, sin solapamientos. Altura medida: 107 px en escritorio (antes mínimo 128 px) y 148 px en móvil (antes mínimo 174 px). Pruebas de consola sin fallos; el navegador advierte sobre `allow-scripts` junto a `allow-same-origin` en el iframe de prueba, que usa contenido propio y no es una frontera de seguridad. No se ha probado el CRUD autenticado.
- Pendiente: evaluar en el dispositivo real y con sesión de usuario; no se certifican FPS ni premios de diseño. Los tests históricos `crm-performance.*` y SOMA siguen sin haberse recibido. Próximo paso: revisar la cabecera en uso y publicar solo cuando se solicite.

## Importación actual · 6 de septiembre de 2026

Esta sección describe el estado comprobado de este directorio y prevalece sobre las referencias históricas del documento original que se conserva debajo.

- Importados los 15 archivos de texto suministrados: `index.html`, cinco CSS en `css/`, seis JavaScript en `js/`, dos informes en `docs/` y este README.
- Incorporadas siete imágenes PNG en `images/`, con los nombres que ya utiliza el HTML. Cuatro proceden de los archivos originales de subida; tejidos, perchero amarillo y sudaderas proceden de los enlaces facilitados. Sin generación, rediseño ni optimización de imágenes.
- HTML, CSS y JavaScript conservados sin cambios. No se ha modificado la configuración de Supabase, la autenticación ni la lógica comercial. No se han importado datos de usuarios ni realizado escrituras remotas.
- Entrada funcional: `/` o `/index.html`, sin parámetros. Incluye la pantalla de acceso y el CRM original; los módulos se cargan desde `css/` y `js/`.
- Verificación de esta importación: pantalla de acceso comprobada visualmente en escritorio (1280×800) y móvil (390×844), con campos y botón visibles, sin solapamientos ni código filtrado. Captura de consola de arranque sin errores JavaScript; aviso de `autocomplete` en el campo de contraseña. No se ha iniciado sesión ni verificado el dashboard autenticado o el CRUD remoto.
- **Archivos no suministrados:** `estudio-frontend/` (SOMA), `tests/` y `_ref/`. Las pruebas y funcionalidades de esas carpetas descritas más abajo son antecedentes del proyecto original, no archivos disponibles ni pruebas ejecutadas aquí.
- Servicios y modelos conservados: backend Supabase `https://rgqgztvnvovjedpxwzks.supabase.co`, endpoints `/auth/v1/`, `/rest/v1/`, `/storage/v1/`; tablas originales `products`, `garment_types`, `drops`, `page_config` y bucket `product-photos`. Estado local en `localStorage`, clave `intensity_crm_v1`, con `inventory`, `sales`, `contacts`, `goals`, `garmentTypes`, `drops` y `page`. No se han creado tablas ni servicios nuevos.
- URL pública de esta copia: no desplegada; no se ha proporcionado dominio de producción.
- Siguientes pasos: indicar los cambios deseados; aportar SOMA o las pruebas si se necesitan; exportar un respaldo desde el CRM original antes de trasladar datos, ya que importar los archivos no transfiere el almacenamiento local de otro dominio o navegador.

---

## Documentación original (histórica)

CRM de una marca de ropa: catálogo por tipos y drops, ventas, seguimiento de pedidos/contactos, metas e indicadores. Frontend estático HTML/CSS/JavaScript importado para trabajar en optimización e interfaz sin rediseñar la base.

## Cabecera «Local Station»

Implementada en `/index.html`, sin nuevas rutas ni parámetros de producción. La cabecera sustituye la anterior: logo original de Intensity Community, nombre INTENSITY, distintivo CRM en Instrument Serif itálica, reloj en Space Grotesk y fecha completa en español. Las fuentes se cargan por Google Fonts; no se generó tipografía ni artwork con IA.

- Logo: `images/intensity-community-logo.png`, original conservado; encuadre mediante SVG sin modificar el archivo.
- Estilos acotados: `css/crm-header.css`.
- Hora y tramos: `js/crm-header.js` (`IntensityHeader.update(date)` y `periodForHour(hour)`).
- Escena SVG pixel art inline: cielo por bandas, montañas, nubes, sol/luna, estrellas y reflejo. El mismo SVG se reutiliza entre tramos.
- Hora local del dispositivo, formato de 24 horas con segundos. Sin API, geolocalización ni clima real. La escena es ilustrativa.
- Tramos locales, inicio incluido y fin excluido: Madrugada 00–05; Amanecer 05–07; Mañana 07–12; Mediodía 12–15; Tarde 15–18; Atardecer 18–20; Noche 20–24.
- Reutiliza el temporizador existente del CRM; actualiza fecha/tramo solo cuando cambian. No añade bucles JS por fotograma. Movimiento CSS a pasos, pausa en segundo plano y soporte de `prefers-reduced-motion`.
- ResizeObserver ajusta el desplazamiento sticky de las pestañas a la altura real. El logo es un botón que vuelve al Resumen.
- No cambia los datos, autenticación, almacenamiento ni el diseño del dashboard, las pestañas o SOMA. La pantalla de acceso conserva su diseño anterior.

**Verificación:** cabecera revisada visualmente en móvil (390×844) y escritorio (1280×800) usando el documento real en la fixture aislada. Pasaron las pruebas de siete tramos, cambio de fecha a medianoche, segundos, conservación del SVG, botón del logo, alineación sticky y regresiones del CRM. Pruebas reproducibles en `/tests/crm-performance.html` con datos ficticios; no conectan a Supabase. No se ha medido esta cabecera en el Moto G60 ni certificado 60 fps.

**Pendiente:** publicar junto con los nuevos archivos y comprobarla en el dispositivo real. Esta actualización no se ha desplegado; no hay nueva URL pública. No incluye meteorología, cálculo astronómico ni selector manual de zona horaria.

## Estado de esta importación

- Importados `index.html`, los tres CSS y los tres JS suministrados.
- Incorporadas seis imágenes en `images/`; actualizadas únicamente las rutas del artwork en el HTML.
- Las cuatro imágenes con URL original de subida se conservan sin transformación. Para tejidos y sudaderas se utilizaron los enlaces disponibles facilitados; no se ha realizado optimización de imagen.
- Se mantienen el diseño, la lógica comercial y la integración Supabase. Se ha optimizado el renderizado del frontend, sin crear servicios backend ni modificar autenticación o datos remotos.
- Revisada la consola al cargar: sin errores JavaScript registrados; aviso sobre `autocomplete` de contraseña.
- Verificada visualmente la pantalla de acceso en escritorio (1280×800) y móvil (390×844): campos y botón visibles, sin solapamiento ni código filtrado.
- Se ha probado el frontend del dashboard con datos ficticios y almacenamiento aislado. El login con credenciales y CRUD contra Supabase **no se han probado**; no se han enviado credenciales ni realizado escrituras remotas. No se ha publicado esta optimización.

## Funcionalidades presentes en el código original

- Acceso con Supabase Auth y recuperación de sesión.
- Resumen: calendario de ventas, seis indicadores, reposición y metas.
- Catálogo: tipos de prendas, drops, piezas, tallas S/M/L/XL, fotos, galerías y orden.
- Registro de ventas y actualización remota del producto; historial local.
- Metas monetarias y de objetos, progreso y vinculación a ganancias.
- Contactos/pedidos, estados de seguimiento y enlace a WhatsApp.
- Estadísticas por día, categoría y producto.
- Respaldo JSON exportable, importación local y herramientas de limpieza.

La presencia en el código no equivale a una validación completa del funcionamiento con el backend.

## Optimización de rendimiento implementada

Primera pasada orientada al Moto G60, sin rediseñar la interfaz:

- Caché visual por revisión de datos/filtros: reutiliza tarjetas al volver a una pestaña; actualiza las ocultas al mostrarlas.
- Contadores, metas y edades de contactos independientes del renderizado de pestañas ocultas.
- Escrituras del DOM agrupadas antes del scroll suave; animaciones de entrada conservadas.
- Formateadores de fecha reutilizados y reloj sin reescribir la fecha cada segundo.
- Textura del calendario movida mediante transform, con el mismo patrón y velocidad.
- Decoración infinita pausada solo lejos del viewport o en segundo plano; se reanuda antes de entrar.
- Gráfico redibujado solo cuando cambia su ancho real.
- Pruebas: equivalencia de contenido de seis pestañas, reutilización/invalidez de caché, filtros, modales, CRUD local ficticio, vaciado/restauración y pausa/reanudación fuera de pantalla. Comparación visual del Resumen en móvil y escritorio sin cambios de diseño detectados.

**No se garantizan aún 60 fps en el Moto.** En dos ejecuciones de la prueba sintética de escritorio, las medianas de vuelta a Ventas fueron 91,9 y 139 ms frente a 282,9 ms del original; no son medidas de FPS y hay variación del entorno. Se conserva el grano global y los desenfoques, que podrían seguir limitando la GPU durante scroll.

Informe, metodología, muestras y límites: [`docs/rendimiento-crm.md`](docs/rendimiento-crm.md).

## Estructura

```
index.html
css/business-status.css
css/restock.css
css/sales-calendar.css
js/business-status.js
js/restock.js
js/sales-calendar.js
js/render-cache.js
js/motion-visibility.js
css/performance.css
tests/crm-performance.html
tests/crm-performance.js
tests/crm-performance-fixture.js
images/active-rail.png
images/low-stock-rail.png
images/inventory-crates.png
images/pending-orders.png
images/margin-cut.png
images/profit-stack.png
docs/revision-inicial.md
docs/rendimiento-crm.md
```

No requiere compilación. Servir con un servidor estático HTTP; abrir `/` o `/index.html`.

## Herramienta adicional: SOMA · Estudio Frontend

Importada de forma independiente en `estudio-frontend/`, sin modificar el HTML, CSS, JavaScript ni datos del CRM.

- Acceso: `/estudio-frontend/` o `/estudio-frontend/index.html` (sin parámetros).
- Salas originales: Encargo, Manual, Tipógrafo y Referencias.
- Genera texto de prompts en el navegador; no llama a modelos ni APIs de IA.
- Incluye los tres scripts originales, logo y 37 imágenes para 38 fichas (26 web y 12 arte; dos fichas comparten Dean Lab).
- Estado del formulario en memoria; no guarda encargos entre recargas ni comparte almacenamiento con el CRM.
- Verificados: carga sin errores de consola, vista inicial en escritorio/móvil, generación de prompt y conservación de la base, selección de referencias, filtros, navegación y snippet tipográfico. Todas las imágenes descargan y se decodifican.
- Portapapeles y descarga mediante interacción real del usuario: pendientes de comprobar; el portapapeles requiere contexto seguro y permisos del navegador.
- No se ha publicado. Documentación específica: `estudio-frontend/README.md`.
- Siguientes pasos: usar el Estudio para definir encargos de interfaz; persistencia de encargos opcional y no implementada.
- `noindex` evita solicitar indexación, pero no protege el acceso. La herramienta no tiene autenticación propia.

## Rutas y parámetros

- `/` y `/index.html`: acceso y CRM en una sola página.
- `/tests/crm-performance.html`: prueba automatizada con datos ficticios, sin parámetros. No conecta a Supabase ni usa el almacenamiento real. No se enlaza desde la interfaz de producción.
- Pestañas internas mediante `switchTab`: `hoy`, `inventario`, `ventas`, `metas`, `contactos`, `stats`, `datos`. No son URLs independientes ni parámetros de consulta.
- CSS, JS e imágenes: rutas relativas indicadas arriba.
- No hay parámetros de URL implementados para filtros o pestañas.
- La landing pública de la marca no forma parte de los archivos recibidos.

## Servicios, datos y URLs

- URL pública de este CRM: pendiente de publicación; no se proporcionó dominio de producción.
- Backend existente: `https://rgqgztvnvovjedpxwzks.supabase.co`.
- API Supabase existente: `/rest/v1/`, `/auth/v1/` y `/storage/v1/` sobre dicho dominio. Requiere la configuración y permisos originales; no es una API pública sin autorización.
- Tablas referenciadas: `products`, `garment_types`, `drops`, `page_config` (configuración con `id=1`). Sus esquemas y políticas RLS no se han recibido ni auditado.
- Bucket referenciado: `product-photos`.
- SDK original: `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`.
- Tipografías Anton, Inter y Fraunces e iconos Material Icons desde Google Fonts.
- No se utilizan la Table API de esta plataforma, CosmosDB, Cloudflare D1 ni R2 en esta importación.

### Estructura local

Clave localStorage: `intensity_crm_v1`, con objeto:

- `inventory`: productos normalizados, `id`, `dbId`, nombre, tipo/drop, estado, costes/precios, stock por talla, foto y galería.
- `garmentTypes`, `drops`: taxonomías del catálogo descargadas.
- `page`: textos, redes, envío y moneda de la landing.
- `sales`: id de venta/producto, talla, cantidad, precio, coste, total, beneficio, canal y fecha.
- `contacts`: nombre, teléfono, canal, producto de interés, estado, notas y seguimiento.
- `goals`: nombre, tipo, objetivo, progreso, vínculo con ventas y foto.

**Importante:** ventas, contactos y metas se guardan localmente en el código recibido, no se sincronizan como registros en Supabase. Cambiar de dominio, dispositivo o navegador no traslada ese historial. Antes de trabajar con datos existentes, exportar el respaldo desde el CRM original. La importación JSON no sube productos automáticamente a Supabase y una descarga posterior del catálogo puede reemplazar su copia local.

## Pendientes y siguientes pasos

1. Publicar la optimización junto con todos sus nuevos archivos y comprobar la fluidez en el Moto G60. Revisar `docs/rendimiento-crm.md`; falta una traza de FPS real del dispositivo.
2. Validar login/CRUD con una sesión de prueba y datos no productivos; no compartir contraseñas en documentación ni código.
3. Optimizar artwork con variantes WebP/AVIF y tamaños adecuados, conservando originales y transparencia.
4. Separar progresivamente CSS y JavaScript inline, preservando contratos y comportamiento.
5. Mejorar accesibilidad de acceso, pestañas y modales; revisar teclado, foco y estados de sincronización.
6. Definir con el responsable del backend la persistencia compartida, transacciones de stock, RLS y aislamiento por usuario. Esta importación no implementa esos servicios.
7. Publicar solo cuando se acuerde; los cambios de este repositorio no actualizan un dominio existente automáticamente.

## Seguridad y límites

La clave `anon` pública de Supabase forma parte del código original; no equivale a una clave administrativa. La seguridad de los datos depende de las políticas del backend, no de ocultar la pantalla con CSS/JS. No se han revisado dichas políticas ni se garantiza su configuración. La caché local no es un almacén seguro y su clave actual no está separada por usuario.
