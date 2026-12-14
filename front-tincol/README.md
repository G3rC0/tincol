
# 🐝 Tincol — Tienda Colmena

Tienda online de prendas de vestir estilo streetwear y casual,
desarrollada con React y Vite, que incorpora un panel administrativo
para la gestión de productos, inventario, pedidos, usuarios y reportes.

El proyecto utiliza un diseño Neo-Brutalism Pop con una interfaz
adaptable a dispositivos móviles y de escritorio.

> Estado actual: frontend funcional con datos simulados.
> Backend planificado: NestJS + TypeScript.
> Base de datos planificada: PostgreSQL.

---

## 1. Funcionalidades

### Tienda pública

- Página de inicio.
- Catálogo de productos.
- Filtros por categoría, talla y precio.
- Detalle de productos.
- Carrusel de imágenes.
- Selección de tallas.
- Carrito de compras.
- Registro de clientes.
- Inicio y cierre de sesión.

### Panel administrativo

- Dashboard con indicadores dinámicos.
- Gráficos de ventas y pedidos.
- Ranking de productos más vendidos.
- Alertas de stock bajo.
- Creación y edición de productos.
- Activación y desactivación de productos.
- Carga de imágenes desde el dispositivo.
- Gestión de variantes y stock por talla.
- Gestión de categorías.
- Gestión de pedidos.
- Historial de estados de pedidos.
- Gestión de usuarios y roles.
- Bloqueo de usuarios.
- Reportes de ventas e inventario.
- Exportación de reportes en PDF y Excel.
- Protección de rutas según el rol.
- Cancelación de pedidos exclusiva del administrador.

### Optimizaciones

- Carga diferida de páginas administrativas mediante React.lazy.
- Indicadores de carga mediante Suspense.
- Importación dinámica de librerías de exportación.
- Footer oculto dentro del panel administrativo.
- Separación entre componentes, páginas y servicios.

---

## 2. Tecnologías

### Frontend

| Tecnología | Versión declarada | Propósito |
|------------|-------------------|-----------|
| React | ^18.3.1 | Interfaz de usuario |
| React DOM | ^18.3.1 | Renderizado |
| Vite | ^5.3.1 | Desarrollo y compilación |
| React Router DOM | ^6.23.1 | Navegación y rutas protegidas |
| Lucide React | ^0.383.0 | Iconos |
| Recharts | ^3.11.3 | Gráficos estadísticos |
| ExcelJS | ^4.4.0 | Exportación Excel |
| jsPDF | ^4.2.1 | Generación de documentos PDF |
| jsPDF AutoTable | ^5.0.9 | Tablas en documentos PDF |
| CSS | — | Diseño y estilos |

### Backend planificado

- Node.js.
- NestJS.
- TypeScript.
- API REST.
- Autenticación mediante JWT.
- Autorización basada en roles.
- Validación de datos en el servidor.

### Base de datos planificada

- PostgreSQL.
- Modelo relacional.
- Restricciones de integridad.
- Transacciones.
- Historial de movimientos.
- Registro de auditoría.

El backend y la conexión con PostgreSQL todavía no están
implementados.

---

## 3. Instalación y ejecución

### Requisitos

- Node.js compatible con las dependencias del proyecto.
- npm.
- Git (opcional para clonar el repositorio).
- Navegador web moderno.

Comprobar las versiones instaladas:

```bash
node -v
npm -v
```

### Clonar el repositorio

```bash
git clone https://github.com/G3rC0/colmena-frontend.git
cd colmena-frontend
```

Si ya dispone del proyecto, abrir una terminal en la carpeta
que contiene el archivo package.json.

### Instalar dependencias

```bash
npm ci
```

Este comando instala las versiones registradas en package-lock.json.

### Configurar variables de entorno

Crear un archivo `.env` en la raíz del proyecto:

```env
VITE_USE_MOCK=true
VITE_API_URL=http://localhost:3000/api
```

| Variable | Descripción |
|----------|-------------|
| VITE_USE_MOCK | Controla el uso de datos simulados del catálogo |
| VITE_API_URL | URL base de la futura API REST |

Mantener VITE_USE_MOCK=true mientras el backend no esté disponible.

Cambiar esta variable a false no conecta automáticamente todos
los módulos administrativos con el backend.

No almacenar contraseñas ni secretos en variables VITE_,
ya que sus valores pueden quedar expuestos en el navegador.

### Iniciar el servidor de desarrollo

```bash
npm run dev
```

Abrir la dirección indicada en la terminal.
Por defecto:

http://localhost:5173

---

## 4. Scripts disponibles

| Comando | Descripción |
|---------|-------------|
| npm ci | Instalación reproducible de dependencias |
| npm install | Instalación y gestión de dependencias |
| npm run dev | Servidor de desarrollo |
| npm run build | Compilación de producción |
| npm run preview | Vista previa de la compilación |
| npm audit | Auditoría de vulnerabilidades |
| npm ls --depth=0 | Dependencias directas instaladas |

### Compilación de producción

```bash
npm run build
```

Los archivos generados se almacenan en `dist/`.

Para comprobar la compilación localmente:

```bash
npm run preview
```

La dirección predeterminada suele ser:

http://localhost:4173

El servidor de preview está destinado a comprobar la compilación
localmente, no a funcionar como servidor de producción.

---

## 5. Estructura del proyecto

```text
front-tincol/
├── .env
├── index.html
├── package.json
├── package-lock.json
├── README.md
├── vite.config.js
│
└── src/
    ├── main.jsx
    ├── App.jsx
    ├── index.css
    │
    ├── components/
    │   ├── ui/
    │   ├── AdminLoading.jsx
    │   ├── AuthModal.jsx
    │   ├── FilterSidebar.jsx
    │   ├── Footer.jsx
    │   ├── ImageCarousel.jsx
    │   ├── Navbar.jsx
    │   ├── ProductCard.jsx
    │   ├── ProtectedRoute.jsx
    │   └── SizePickerModal.jsx
    │
    ├── constants/
    │   └── catalog.js
    │
    ├── context/
    │   ├── AuthContext.jsx
    │   └── CartContext.jsx
    │
    ├── data/
    │   └── products.js
    │
    ├── hooks/
    │   ├── useAsync.js
    │   ├── useProducts.js
    │   ├── useRequireAuth.js
    │   └── useToast.js
    │
    ├── pages/
    │   ├── HomePage.jsx
    │   ├── CatalogPage.jsx
    │   ├── ProductDetailPage.jsx
    │   ├── CartPage.jsx
    │   ├── AuthPage.jsx
    │   ├── NotFoundPage.jsx
    │   │
    │   └── admin/
    │       ├── components/
    │       │   ├── OrderStatusBadge.jsx
    │       │   └── StatCard.jsx
    │       ├── AdminLayout.jsx
    │       ├── AdminDashboardPage.jsx
    │       ├── AdminProductsPage.jsx
    │       ├── AdminProductFormPage.jsx
    │       ├── AdminCategoriesPage.jsx
    │       ├── AdminOrdersPage.jsx
    │       ├── AdminOrderDetailPage.jsx
    │       ├── AdminUsersPage.jsx
    │       ├── AdminReportsPage.jsx
    │       └── admin.css
    │
    ├── services/
    │   ├── productService.js
    │   ├── adminProductService.js
    │   ├── categoryService.js
    │   ├── dashboardService.js
    │   ├── orderService.js
    │   ├── reportService.js
    │   └── userService.js
    │
    ├── styles/
    │   └── tokens.css
    │
    └── utils/
        ├── api.js
        ├── exportReport.js
        ├── formatDate.js
        ├── formatPrice.js
        ├── imageToDataUrl.js
        └── validateEmail.js
```

### Responsabilidades

| Directorio | Responsabilidad |
|------------|-----------------|
| components | Componentes reutilizables |
| constants | Constantes y configuraciones |
| context | Estado global de la aplicación |
| data | Datos iniciales de simulación |
| hooks | Lógica reutilizable de React |
| pages | Pantallas de la aplicación |
| pages/admin | Pantallas administrativas |
| services | Acceso a datos y reglas de negocio |
| styles | Variables y estilos compartidos |
| utils | Funciones auxiliares |

El archivo `.env` se crea localmente durante la configuración.

---

## 6. Rutas de la aplicación

### Rutas públicas

| Ruta | Página |
|------|--------|
| / | Inicio |
| /catalogo | Catálogo de productos |
| /catalogo?cat=Hoodies | Catálogo filtrado |
| /producto/:id | Detalle del producto |
| /carrito | Carrito de compras |
| /auth | Autenticación |
| /auth?mode=login | Inicio de sesión |
| /auth?mode=register | Registro |
| * | Página no encontrada |

El acceso al catálogo no requiere iniciar sesión.
Las operaciones que requieren autenticación se controlan
desde el frontend.

### Rutas administrativas

| Ruta | Página | Roles autorizados |
|------|--------|-------------------|
| /admin | Dashboard | Admin, Vendedor |
| /admin/productos | Productos | Admin |
| /admin/productos/nuevo | Nuevo producto | Admin |
| /admin/productos/:id/editar | Editar producto | Admin |
| /admin/categorias | Categorías | Admin |
| /admin/pedidos | Pedidos | Admin, Vendedor |
| /admin/pedidos/:id | Detalle del pedido | Admin, Vendedor |
| /admin/usuarios | Usuarios | Admin |
| /admin/reportes | Reportes | Admin |

Las rutas administrativas están protegidas mediante
ProtectedRoute.jsx.

El Footer no se muestra dentro de /admin ni en sus rutas hijas.

La ruta /admin/auditoria está planificada, pero todavía
no se encuentra implementada.

---

## 7. Autenticación y roles

La autenticación actual utiliza localStorage como mecanismo
de simulación.

Todos los usuarios ingresan mediante la misma pantalla
de inicio de sesión de la tienda.

### Roles

- `admin`: administrador del sistema.
- `vendedor`: personal encargado de gestionar pedidos.
- `cliente`: usuario registrado de la tienda.

Existen dos roles administrativos: admin y vendedor.

El rol cliente no tiene acceso al panel administrativo.

### Matriz de permisos

| Funcionalidad | Admin | Vendedor | Cliente |
|---------------|:-----:|:--------:|:-------:|
| Consultar catálogo | Sí | Sí | Sí |
| Acceder al Dashboard | Sí | Sí | No |
| Consultar ventas e indicadores | Sí | Sí | No |
| Gestionar productos | Sí | No | No |
| Gestionar categorías | Sí | No | No |
| Gestionar inventario | Sí | No | No |
| Consultar pedidos del panel | Sí | Sí | No |
| Confirmar pagos | Sí | Sí | No |
| Marcar pedidos como enviados | Sí | Sí | No |
| Marcar pedidos como entregados | Sí | Sí | No |
| Cancelar pedidos | Sí | No | No |
| Gestionar usuarios | Sí | No | No |
| Generar reportes | Sí | No | No |
| Exportar reportes | Sí | No | No |

La confirmación de pagos representa un cambio manual de estado.
No implica una integración con una pasarela de pagos real.

### Usuarios de prueba

| Rol | Correo | Contraseña |
|-----|--------|------------|
| Administrador | admin@colmena.com | admin123 |
| Vendedor | vendedor@colmena.com | vendedor123 |

Los usuarios de prueba se encuentran definidos en:

`src/context/AuthContext.jsx`

Para probar el rol cliente, registrar una cuenta desde
la pantalla de autenticación.

Estas credenciales son públicas y exclusivamente para
desarrollo local. No deben utilizarse en producción.

---

## 8. Gestión de productos e inventario

El administrador puede crear, editar, activar y desactivar
productos desde el panel administrativo.

Cada producto contiene información como:

- Identificador.
- Nombre.
- Descripción.
- Precio.
- Categoría.
- Imágenes.
- Estado activo o inactivo.
- Variantes por talla.
- Stock por variante.

### Desactivación de productos

Los productos se desactivan mediante borrado lógico.

Esto permite conservar su información para futuras consultas
y relaciones con pedidos históricos.

### Stock mínimo

El stock mínimo está definido mediante la constante STOCK_MIN
en adminProductService.js.

```js
export const STOCK_MIN = 3
```

| Stock | Estado |
|-------|--------|
| 0 unidades | Sin stock |
| 1 a 3 unidades | Stock bajo |
| Más de 3 unidades | Stock normal |

Las alertas de inventario consideran las variantes de
productos activos.

### Imágenes

Las imágenes se seleccionan desde el dispositivo del administrador.

Durante la simulación pueden almacenarse localmente como Data URL.
El almacenamiento definitivo de archivos se implementará
posteriormente en el backend.

---

## 9. Gestión de pedidos

Los pedidos tienen los siguientes estados:

- Pendiente.
- Pagado.
- Enviado.
- Entregado.
- Cancelado.

### Transiciones permitidas

```mermaid
flowchart TD
    P[Pendiente] --> PA[Pagado]
    PA --> E[Enviado]
    E --> EN[Entregado]
    P -->|Solo administrador| C[Cancelado]
    PA -->|Solo administrador| C
```

### Permisos por estado

| Estado actual | Administrador | Vendedor |
|---------------|---------------|----------|
| Pendiente | Pagar o cancelar | Pagar |
| Pagado | Enviar o cancelar | Enviar |
| Enviado | Entregar | Entregar |
| Entregado | Sin transiciones | Sin transiciones |
| Cancelado | Sin transiciones | Sin transiciones |

Los pedidos entregados y cancelados se consideran finalizados.

### Validaciones

Las transiciones y los permisos se centralizan en:

`src/services/orderService.js`

Funciones principales:

- nextStates(): obtiene las transiciones válidas.
- allowedNextStates(): filtra las transiciones según el rol.
- changeOrderStatus(): valida y actualiza el estado.

Cada cambio registra el estado, la fecha y el usuario responsable
en el historial del pedido.

Este historial no sustituye al futuro módulo de auditoría general.

---

## 10. Dashboard

El Dashboard está disponible para administradores y vendedores.

Los indicadores se calculan dinámicamente a partir de los datos
de los servicios locales, en lugar de utilizar valores fijos.

### Indicadores

| Indicador | Criterio |
|-----------|----------|
| Ventas del mes | Total de ventas del mes actual |
| Pedidos del mes | Pedidos creados durante el mes |
| Pedidos pendientes | Pedidos en estado Pendiente |
| Ventas por día | Ventas de los últimos 7 días |
| Pedidos por estado | Cantidad agrupada por estado |
| Productos más vendidos | Top 5 por unidades vendidas |
| Stock bajo | Variantes activas con stock igual o inferior a 3 |

### Reglas de ventas

Se consideran ventas los pedidos en estado:

- Pagado.
- Enviado.
- Entregado.

No se consideran ventas los pedidos pendientes o cancelados.

Actualmente se utiliza la fecha de creación del pedido
para los filtros temporales y su importe total, incluido el envío.

El ranking de productos y la distribución por estados
consideran todos los pedidos almacenados.

### Fuentes de información

- orderService.js
- adminProductService.js
- reportService.js

Los cálculos se concentran en dashboardService.js.

Los indicadores se actualizan al volver a consultar la pantalla.
Todavía no existe actualización en tiempo real.

---

## 11. Reportes

El módulo de reportes es exclusivo del administrador.

### Reporte de ventas

Permite consultar:

- Ingresos.
- Cantidad de pedidos.
- Unidades vendidas.
- Ticket promedio.
- Ventas por día.
- Detalle de pedidos.

Periodos disponibles:

- Hoy.
- Últimos 7 días.
- Últimos 30 días.
- Este mes.

### Reporte de inventario

Permite consultar las existencias de los productos activos
y sus variantes.

Incluye estados de stock normal, bajo y agotado.

### Exportación

| Formato | Librería |
|---------|----------|
| Excel (.xlsx) | ExcelJS |
| PDF (.pdf) | jsPDF y jsPDF AutoTable |

La generación de archivos se concentra en:

`src/utils/exportReport.js`

Las librerías de exportación se importan dinámicamente
cuando se necesitan.

---

## 12. Arquitectura actual

```mermaid
flowchart TD
    A[Usuario] --> B[React - Interfaz]
    B --> C[Contextos y hooks]
    B --> D[Servicios del frontend]
    C --> D
    D --> E[localStorage y datos simulados]
```

La arquitectura separa las pantallas de las operaciones
sobre los datos.

### Servicios

| Servicio | Responsabilidad |
|----------|-----------------|
| productService.js | Catálogo público |
| adminProductService.js | Productos e inventario administrativo |
| categoryService.js | Categorías |
| orderService.js | Pedidos y transiciones |
| dashboardService.js | Indicadores estadísticos |
| reportService.js | Reportes de ventas e inventario |
| userService.js | Gestión de usuarios |

Cuando el backend esté disponible, los servicios deberán
adaptarse para consumir la API REST.

### Almacenamiento actual

La persistencia local utiliza localStorage.

Los datos pertenecen al navegador y al origen web donde
se ejecuta la aplicación.

No existe sincronización entre computadoras o usuarios
que utilicen navegadores diferentes.

Eliminar los datos locales puede provocar la pérdida
de cambios realizados durante la simulación.

### Limitación del catálogo

En el código original, productService.js utiliza un catálogo
de ejemplo separado de los productos administrativos.

La sincronización definitiva entre ambos módulos se
deberá comprobar durante las pruebas de integración.

---

## 13. Optimización del frontend

Las páginas administrativas utilizan React.lazy y Suspense
para reducir la carga inicial del catálogo público.

```jsx
const AdminDashboardPage = lazy(
  () => import('./pages/admin/AdminDashboardPage')
)
```

La división del código permite descargar los módulos
administrativos cuando se necesitan.

AdminLoading.jsx proporciona una interfaz de carga.

El layout administrativo mantiene su menú lateral mientras
se cargan las páginas hijas.

Las librerías de PDF y Excel utilizan importaciones dinámicas.

La hoja de estilos administrativa se carga inicialmente
para que el indicador de carga tenga sus estilos disponibles.

---

## 14. Sistema de diseño

Tincol utiliza el estilo Neo-Brutalism Pop.

Características:

- Bordes gruesos.
- Sombras sólidas.
- Colores contrastantes.
- Tipografía moderna.
- Componentes reutilizables.
- Diseño adaptable.

### Colores y tipografías

| Elemento | Valor |
|----------|-------|
| Color principal | #FFDE59 |
| Color secundario | #FF6B6B |
| Verde | #4ADE80 |
| Tipografía de títulos | Space Grotesk |
| Tipografía de contenido | Plus Jakarta Sans |
| Tipografía monoespaciada | JetBrains Mono |

Los estilos se distribuyen principalmente entre:

- src/index.css
- src/styles/tokens.css
- src/pages/admin/admin.css

---

## 15. Arquitectura futura

```mermaid
flowchart TD
    A[React - Frontend] -->|HTTP / API REST| B[NestJS]
    B --> C[Controllers]
    C --> D[Services]
    D --> E[Acceso a datos]
    E --> F[(PostgreSQL)]
```

La arquitectura definitiva tendrá tres capas principales:

1. Frontend: React.
2. Backend: NestJS con TypeScript.
3. Base de datos: PostgreSQL.

### Módulos previstos en NestJS

- Auth.
- Users.
- Products.
- Categories.
- Inventory.
- Orders.
- Dashboard.
- Reports.
- Audit.

Los nombres, entidades y endpoints definitivos se establecerán
durante las siguientes fases de desarrollo.

### Integración

El cliente HTTP centralizado se encuentra en:

`src/utils/api.js`

La URL base de la futura API se configura mediante:

```env
VITE_API_URL=http://localhost:3000/api
```

La conexión incluirá:

- Autenticación real.
- Validación de permisos en el servidor.
- Persistencia en PostgreSQL.
- Gestión centralizada de productos y categorías.
- Control de inventario.
- Gestión de pedidos.
- Consultas estadísticas.
- Generación de reportes.
- Registro de auditoría.

---

## 16. Seguridad y limitaciones actuales

Este frontend constituye una simulación funcional
y no debe utilizarse en producción sin un backend seguro.

Limitaciones:

- Contraseñas de prueba almacenadas en texto plano.
- Sesiones simuladas mediante localStorage.
- Roles manipulables desde el navegador.
- Validaciones ejecutadas únicamente en el frontend.
- Datos sin sincronización entre dispositivos.
- Capacidad limitada para almacenar imágenes.
- Ausencia de una base de datos conectada.
- Ausencia de auditoría general.
- Ranking de productos agrupado provisionalmente por nombre.
- Ausencia de garantías transaccionales para stock y pedidos.

Antes de producción se deberá implementar:

- Hash de contraseñas mediante bcrypt o Argon2.
- Autenticación segura y expiración de sesiones.
- Guards de NestJS.
- DTOs y validación de entradas.
- Autorización de operaciones en el servidor.
- Restricciones de integridad en PostgreSQL.
- Transacciones para ventas e inventario.
- Gestión de archivos.
- Protección de datos personales.
- Auditoría de operaciones.
- Pruebas de seguridad.

---

## 17. Roadmap

### Fase 1 — Tienda pública

- [x] Página de inicio.
- [x] Catálogo.
- [x] Detalle de productos.
- [x] Carrito.
- [x] Autenticación simulada.

### Fase 2 — Panel administrativo

- [x] Rutas protegidas.
- [x] Layout administrativo.
- [x] Dashboard.
- [x] Productos.
- [x] Categorías.
- [x] Pedidos.
- [x] Usuarios.
- [x] Reportes.
- [x] Exportación PDF y Excel.

### Fase 3 — Detalles y optimización

- [x] Dashboard con datos dinámicos.
- [x] React.lazy y Suspense.
- [x] Ocultar Footer administrativo.
- [x] Cancelación exclusiva del administrador.
- [x] Verificar dependencias e instalación.
- [ ] Actualizar y validar README.
- [ ] Pruebas finales del frontend.

### Fase 4 — PostgreSQL

- [ ] Revisar el modelo entidad-relación.
- [ ] Adaptar el esquema SQL existente.
- [ ] Definir roles y restricciones.
- [ ] Definir entidades y relaciones.
- [ ] Diseñar el control de inventario.
- [ ] Diseñar el historial de estados.
- [ ] Diseñar la estructura de auditoría.
- [ ] Preparar datos iniciales.
- [ ] Validar la integridad del modelo.

### Fase 5 — Backend NestJS

- [ ] Crear proyecto NestJS con TypeScript.
- [ ] Configurar la conexión con PostgreSQL.
- [ ] Implementar autenticación y autorización.
- [ ] Implementar módulos y servicios.
- [ ] Implementar API REST.
- [ ] Implementar validaciones.
- [ ] Implementar pruebas del backend.

### Fase 6 — Integración

- [ ] Conectar React con NestJS.
- [ ] Reemplazar servicios simulados.
- [ ] Sincronizar catálogo e inventario.
- [ ] Validar persistencia de datos.
- [ ] Integrar reportes y Dashboard.

### Fase 7 — Auditoría

- [ ] Registrar usuario responsable.
- [ ] Registrar acciones y fechas.
- [ ] Registrar valores anteriores y nuevos.
- [ ] Implementar consultas de auditoría.
- [ ] Crear pantalla administrativa de auditoría.

### Fase 8 — Pruebas y despliegue

- [ ] Pruebas funcionales.
- [ ] Pruebas de integración.
- [ ] Pruebas de seguridad.
- [ ] Pruebas de rendimiento.
- [ ] Preparar entorno de producción.
- [ ] Despliegue.

---

## 18. Convenciones de desarrollo

- Trabajar por fases.
- Validar cada funcionalidad antes de avanzar.
- Separar la interfaz de las reglas de negocio.
- Evitar duplicar lógica entre componentes.
- Conservar la integridad de los datos.
- Utilizar borrado lógico para productos.
- Mantener las dependencias versionadas.
- No publicar node_modules, dist ni archivos .env.
- Actualizar la documentación conforme avance el proyecto.

---

## 19. Autor

**Gerson**

GitHub: [@G3rC0](https://github.com/G3rC0)

Universidad Mayor de San Andrés (UMSA) — Informática.
