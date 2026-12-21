# Manual de Usuario: Mundo Librería

## 1. Introducción

Bienvenido al manual de usuario de la plataforma de e-commerce "Mundo Librería". Este documento proporciona una guía detallada sobre cómo utilizar las funcionalidades del sitio, tanto para los clientes que desean comprar productos como para los administradores que gestionan la plataforma.

---

## 2. Guía para Clientes

Esta sección está dedicada a los usuarios que visitan la tienda para comprar productos.

### 2.1. Registro de una Cuenta Nueva

Para comprar en Mundo Librería necesitas una cuenta:

1.  Haz clic en **"Mi cuenta"** (arriba a la derecha) y luego en **"Crea tu cuenta gratis"**.
2.  Completa nombre, RUT, teléfono, correo y contraseña. Bajo la contraseña verás qué requisitos ya cumple: 8 caracteres, mayúscula y minúscula, un número y un símbolo.
3.  Haz clic en **"Crear cuenta"**. Volverás al inicio de sesión con tu correo ya escrito.

### 2.2. Iniciar Sesión

1.  Haz clic en **"Mi cuenta"**.
2.  Ingresa tu **correo** y tu **contraseña** (el ícono del ojo permite verla mientras la escribes).
3.  Haz clic en **"Ingresar"**. Si venías de una página que pedía sesión (por ejemplo, el carrito), vuelves a ella.

### 2.3. Encontrar Productos

*   **Portada:** muestra las categorías, los **más vendidos** y las **novedades**.
*   **Buscador:** al escribir aparecen sugerencias con foto y precio; con **Enter** ves todos los resultados.
*   **Catálogo:** desde la barra de categorías o **"Todo el catálogo"**. Puedes filtrar por categoría, subcategoría y rango de precio, y ordenar por recientes, más vendidos, precio o nombre. En el celular, los filtros se abren con el botón **"Filtros"**.
*   **Ficha del producto:** fotos con zoom (pasa el cursor o haz clic para ampliar), disponibilidad, descripción, ficha técnica, productos similares y los que viste recientemente. El botón de **compartir** copia el enlace del producto.

### 2.4. Agregar Productos al Carrito

1.  Haz clic en **"Agregar"** en la tarjeta del producto, o abre el producto, elige la cantidad y haz clic en **"Agregar al carrito"**.
2.  Se abrirá el carrito lateral con el producto destacado como **"Agregado"**.
3.  En la ficha del producto, **"Comprar ahora"** agrega el producto y te lleva directo a finalizar la compra.

Si no has iniciado sesión, el sistema te pedirá hacerlo y luego te devolverá al producto.

### 2.5. Ver y Gestionar el Carrito

*   En el **carrito lateral** (botón del carrito, que muestra la cantidad y el total) puedes cambiar cantidades con **−** y **+** o quitar productos con el ícono de basurero.
*   **"Ver carrito completo"** abre la página del carrito, con el resumen y la opción **"Vaciar carrito"**.
*   Si un producto se agotó o bajó su stock, aparece marcado en rojo y hay que ajustarlo antes de continuar.

### 2.6. Proceso de Compra (Checkout)

La compra se hace en pasos, indicados arriba de la página:

1.  **Tus datos:** nombre, correo, teléfono y dirección de envío (se completan con los datos de tu perfil).
2.  **Pago:** elige el método:
    *   **Transferencia:** se muestran los datos bancarios de la tienda; el pedido queda *Pendiente* hasta que se confirme el pago.
    *   **Efectivo:** pagas al recibir; el pedido queda *Pendiente*.
    *   **Tarjeta:** por ahora solo existe como simulación en el entorno de desarrollo; en la tienda publicada no aparece.
3.  **Revisa y confirma:** revisa todo (cada parte tiene un botón **"Editar"**) y haz clic en **"Confirmar pedido"**.

Al terminar verás el número de tu pedido y qué sigue según el método de pago, y recibirás un correo con el detalle.

### 2.7. Mi Cuenta: Pedidos y Perfil

Desde el menú de tu nombre (arriba a la derecha) entras a **Mi cuenta**, que muestra cuántos pedidos tienes, cuántos están en curso y el total comprado.

*   **Mis pedidos:** lista con fotos de los productos y el avance de cada pedido. Puedes filtrar por *En curso*, *Entregados* o *Cancelados*.
*   **Detalle de un pedido:** muestra el seguimiento (Recibido → Pagado → Enviado → Entregado) con sus fechas, los productos y los datos de envío. Si pagaste por transferencia y el pedido sigue pendiente, también ves los datos bancarios. Además puedes:
    *   **"Comprar de nuevo":** vuelve a agregar al carrito los productos del pedido que sigan disponibles.
    *   **"¿Dudas con tu pedido?":** abre WhatsApp con el número del pedido ya escrito.
*   **Mi perfil:** actualiza tu nombre, teléfono y dirección (el RUT y el correo no se pueden cambiar). En **Seguridad** puedes cambiar tu contraseña escribiendo primero la actual.

### 2.8. Contacto

La página **"Contacto"** reúne WhatsApp, teléfono, correo, dirección (con el botón **"Cómo llegar"**), horarios, redes sociales y el mapa. También tiene un formulario **"Envíanos un mensaje"**: el mensaje llega al correo de la tienda configurado en el panel, y la respuesta llega al correo que escribas.

### 2.9. Recuperar tu Contraseña

1.  En la página de inicio de sesión, haz clic en **"¿La olvidaste?"**.
2.  Ingresa tu correo; recibirás un enlace válido por 1 hora para crear una nueva contraseña.

### 2.10. Cerrar Sesión

Abre el menú de tu nombre (arriba a la derecha) y haz clic en **"Cerrar sesión"**. También está disponible en **Mi cuenta**.

---

## 3. Guía para Administradores

Esta sección describe cómo utilizar el panel de administración para gestionar la tienda.

### 3.1. Acceso al Panel de Administración

La tienda no muestra ningún enlace al panel: los administradores entran por el mismo inicio de sesión que los clientes.

1.  Haz clic en **"Iniciar sesión"** en la cabecera de la tienda (o abre directamente la dirección de la tienda seguida de `/admin`).
2.  En el campo **"Correo electrónico"** escribe tu **usuario de administrador** (por ejemplo `ingrid`) y luego tu contraseña. Tras 5 intentos fallidos, el acceso se bloquea durante 15 minutos.
3.  Entrarás directo al **Panel de Administración**. El menú lateral da acceso a todas las secciones, y **"Ver tienda"** te lleva de vuelta a la tienda.
4.  Mientras tengas la sesión de administrador abierta, la cabecera de la tienda muestra el botón **"Panel admin"**.

### 3.2. Dashboard

Es la primera pantalla del panel. Arriba eliges el período: **7 días, 30 días, 90 días o 12 meses**.

*   **Indicadores:** ventas, pedidos, ticket promedio y clientes nuevos, cada uno con su variación respecto del período anterior (flecha verde si subió, roja si bajó). Las ventas y el ticket promedio cuentan solo pedidos pagados, enviados o entregados.
*   **Requiere atención:** pagos por confirmar (y el monto en espera), pedidos pagados por enviar, productos agotados y con stock bajo. Cada tarjeta te lleva directo a la lista filtrada.
*   **Gráfico de ventas:** por día, semana o mes según el período. Pasa el cursor sobre una columna para ver el monto y la cantidad de pedidos; el botón **"Ver tabla"** muestra los mismos datos como tabla.
*   **Ventas por categoría** y **productos más vendidos** del período.
*   **Stock crítico** y **últimos pedidos**.

El menú lateral muestra contadores en **Pedidos** (pagos por confirmar + pedidos por enviar) y en **Productos** (stock bajo). Se actualizan solos cada minuto.

Todas las fechas se calculan en hora de Chile.

### 3.3. Gestión de Productos

*   **Resumen y filtros:** arriba ves cuántos productos hay en total, visibles, ocultos, con stock bajo y agotados (clic en cada uno para filtrar). También puedes filtrar por categoría, estado y stock, y buscar por nombre, código o marca.
*   **Ajuste rápido de stock:** haz clic en el número de stock de un producto, escribe la nueva cantidad y presiona **Enter** (o **Esc** para cancelar).
*   **Unidades vendidas:** la columna **Vendidos** muestra cuántas unidades se han vendido de cada producto (sin contar pedidos cancelados).
*   **Acciones en lote:** marca varios productos con las casillas y usa la barra que aparece abajo para **mostrarlos**, **ocultarlos** o **exportarlos**.
*   **Exportar:** el botón **"Exportar"** descarga un archivo CSV (se abre en Excel) con los productos filtrados.
*   **Etiqueta:** el ícono de código de barras de cada fila abre el generador de etiquetas con ese producto ya elegido.

#### 3.3.1. Agregar un Nuevo Producto

1.  Haz clic en el botón **"+ Nuevo Producto"**.
2.  Se abrirá un formulario donde deberás completar los siguientes campos:
    *   **Nombre:** Nombre del producto.
    *   **Código de Barras:** Opcional. Si lo dejas en blanco, el sistema generará uno automáticamente.
    *   **Imagen:** Sube una imagen para el producto (JPG, PNG, WEBP).
    *   **Precio y Stock:** Define el precio y la cantidad inicial.
    *   **Descripción, Marca, Color:** Añade detalles adicionales.
    *   **Categoría y Familia:** Asigna el producto a una categoría y, opcionalmente, a una familia (subcategoría).
    *   **Estado:** `Activo` (visible en la tienda) o `Inactivo` (oculto).
3.  Haz clic en **"Guardar"** para añadir el producto.

#### 3.3.2. Editar un Producto

1.  En la tabla de productos, busca el producto (puedes filtrar por nombre, código o categoría y ordenar por cualquier columna).
2.  En la columna "Acciones", haz clic en **Editar**.
3.  Se abrirá un formulario con la información actual del producto. Modifica los campos que necesites.
4.  Haz clic en **"Guardar"**.

#### 3.3.3. Ocultar un Producto

Para no afectar los pedidos históricos, los productos no se borran. En su lugar se marcan como "Inactivos".

1.  En la columna **Estado**, haz clic en la etiqueta **Visible** del producto.
2.  El producto pasará a **Oculto** y dejará de verse en la tienda. Haz clic de nuevo para volver a mostrarlo.

### 3.4. Gestión de Categorías y Familias

Desde el menú lateral del panel de administración, puedes acceder a las secciones para:

*   **Gestionar Categorías:** Crear, ver, editar y eliminar las categorías principales de la tienda (ej. `Papelería`).
*   **Gestionar Familias:** Administrar las subcategorías que pertenecen a una categoría principal (ej. `Lápices` dentro de `Papelería`).

### 3.5. Gestión de Clientes

En la sección **"Clientes"** ves a todos los clientes registrados, con su cantidad de pedidos, **total pagado**, último pedido y fecha de registro (ordenados por los que más han comprado).

*   **Ficha del cliente:** haz clic en su nombre para ver sus datos, sus totales y todos sus pedidos (cada uno enlaza a su detalle).
*   **Editar** su información (RUT, nombre, correo, teléfono y dirección).
*   **Eliminar** una cuenta. Los clientes que tienen pedidos no se pueden eliminar, para conservar el historial de ventas.
*   **Exportar** la lista a CSV.

### 3.6. Gestión de Pedidos

*   **Pestañas por estado** (Todos, Pendiente, Pagado, Enviado, Entregado, Cancelado) con la cantidad de pedidos en cada una, y un filtro por fecha (últimos 7, 30 o 90 días).
*   Haz clic en **"Gestionar"** para abrir la ficha del pedido: datos de contacto y envío, productos, total e **historial** de todos sus cambios (quién lo hizo, cuándo y con qué nota).
*   **Actualizar el pedido:** elige el nuevo estado (el formulario sugiere el siguiente paso habitual), escribe una nota opcional (por ejemplo el número de seguimiento del despacho) y marca **"Avisar al cliente por correo"** si quieres que reciba un aviso; la nota se incluye en ese correo. También puedes dejar el mismo estado y solo agregar una nota.
*   El cliente ve el **seguimiento** de su pedido (estados y fechas) en "Mis pedidos".
*   **Exportar** los pedidos filtrados a CSV.

Al **cancelar** un pedido, el stock de sus productos vuelve al inventario. Un pedido cancelado no se puede reactivar.

### 3.7. Gestión de Administradores

1.  En el menú lateral, entra a **"Administradores"**.
2.  Verás la lista de administradores y podrás eliminar cuentas (no puedes eliminar tu propia cuenta ni la última que quede).
3.  Para añadir uno nuevo, haz clic en **"Nuevo administrador"**, completa el usuario y una contraseña segura, y guarda. El usuario no puede ser un correo (no puede contener `@`), porque se escribe en el mismo campo que el correo de los clientes.

Para cambiar tu propia contraseña, haz clic en **"Cambiar contraseña"** junto a tu nombre. Se cerrarán tus sesiones abiertas en otros equipos. Por seguridad, la sesión del panel dura como máximo 8 horas.

### 3.8. Generador de Códigos de Barras

El sistema genera códigos de barras automáticamente para los productos nuevos. Para imprimir una etiqueta, entra a **"Códigos de barras"** en el menú, elige el producto y haz clic en **"Imprimir etiqueta"**.

### 3.9. Configuración de la Tienda

En **Ajustes → Tienda** editas los datos que ven tus clientes, sin tocar el código:

*   **Contacto:** teléfono, correo y dirección (página de Contacto).
*   **Horarios de atención:** filas de "días" y "horario" que aparecen en el pie de página (agrega o quita filas).
*   **Redes sociales:** enlaces de WhatsApp, Instagram y Facebook. Si dejas uno vacío, su ícono no se muestra.
*   **Datos para transferencia:** banco, cuenta, RUT, etc. Se muestran en el checkout al elegir transferencia y se incluyen en el correo de confirmación del pedido.

Haz clic en **"Guardar cambios"**: se reflejan de inmediato en la tienda.
