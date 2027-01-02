# Loja Gas · Desarrollo conectado

En la rama develop usa la [guía de integración con NestJS y PostGIS](../services/api-analitica/WEB.md). La aplicación React requiere un JWT válido y la API en ejecución.

> El contenido siguiente documenta el prototipo anterior. Sus accesos de demostración y su simulador de roles ya no están activos.

---

# Guía Completa del Prototipo React — LOJAGAS Intelligence Studio (`web-gateway`)

**Sistema de Analítica Geográfica Comercial y Operativa (Integración con Odoo ERP)**  
**Capa 1: Presentación (`clients/web-gateway`) · Basado en el Modelo 4+1 de Kruchten y Prototipo UX/UI v7.0**

---

## 1. Introducción y contenido de la carpeta `PROTOTIPO FRONTEND`

Esta carpeta reúne tanto los insumos originales del proyecto como la implementación funcional en **React + TypeScript** ubicada en `web-gateway/`.

| Elemento | Descripción |
| :--- | :--- |
| `Inf_Prototipo.md` | Documento técnico del rol Front-end: define el stack tecnológico, la arquitectura 4+1, normas ISO/WCAG/OWASP, los 6 perfiles RBAC y la matriz de trazabilidad Front-end → Backend. |
| `LOJAGAS_Prototipo_v7.0_Loja_Zamora.html` | Prototipo estático de referencia UX/UI v7.0 con identidad corporativa, polígonos GeoJSON de Loja y Zamora Chinchipe, métricas agregadas del corte y controles de accesibilidad. |
| `lojagas_datos_20261214_1810.xlsx` | Extracción real de Odoo ERP (10 hojas: `Resumen`, `Distribuidores`, `Bodegas`, `Errores`, `Campos API`, `Extra_vehiculos`, `Extra_conductores`, `Extra_cupo`, `Extra_periodo`, `Extra_estadoCuenta`). |
| `lojagas_bodegas_20261214_1810.csv` | Exportación tabular de las 134 bodegas con sus coordenadas, estado operativo, documentación ARCH y cupos por producto en formato JSON. |
| `web-gateway/` | **Aplicación SPA en React + TypeScript + Vite**, lista para ejecutar, que integra el diseño de v7.0, el inicio de sesión corporativo, los 7 módulos lazy-loaded y un API Gateway simulado alimentado con los datos reales de Odoo. |
| `GUIA_PROTOTIPO_REACT.md` | Este documento de referencia y puesta en marcha. |

---

## 2. Requisitos previos

Para ejecutar el prototipo en cualquier computadora necesitas:

1. **Node.js** versión **18 o superior** (verificado en **Node.js v26.13.1** y **npm 11.20.0**).
2. **npm** (incluido al instalar Node.js).
3. **Navegador web moderno** (Chrome, Edge, Firefox o Safari) con soporte WebGL para renderizado acelerado de mapas con MapLibre GL + Deck.gl.  
   > **Nota:** Si el navegador o máquina no tiene WebGL habilitado, la aplicación activa automáticamente el **mapa SVG provincial interactivo** como respaldo accesible (`T-03`).

Para comprobar si tienes Node.js y npm instalados, ejecuta en tu terminal:

```powershell
node -v
npm -v
```

---

## 3. Guía rápida paso a paso para correr el prototipo

### Opción A: Windows (PowerShell)

```powershell
# 1. Entrar a la carpeta del proyecto React
cd "PROTOTIPO FRONTEND\web-gateway"

# 2. Instalar dependencias (solo la primera vez o tras cambios en package.json)
npm install

# 3. Iniciar el servidor de desarrollo
npm run dev
```

### Opción B: macOS / Linux (Bash / Zsh)

```bash
# 1. Entrar a la carpeta del proyecto React
cd "PROTOTIPO FRONTEND/web-gateway"

# 2. Instalar dependencias
npm install

# 3. Iniciar el servidor de desarrollo
npm run dev
```

Una vez ejecutado `npm run dev`, abre en tu navegador la URL que muestra Vite (por defecto **`http://localhost:5173`**).  
Al no haber una sesión activa en `sessionStorage`, la aplicación te llevará automáticamente a la pantalla de inicio de sesión (`/login`).

### Comandos disponibles en `package.json`

| Comando | Qué hace |
| :--- | :--- |
| `npm run dev` | Levanta el servidor local de desarrollo con recarga rápida (HMR). |
| `npm run import-data` | Ejecuta `node scripts/import-odoo-data.mjs` para regenerar `src/data/odooSnapshot.json`, `src/data/geography.json` y los logos SVG desde los archivos originales de `PROTOTIPO FRONTEND/` y `prototipo/`. |
| `npm run typecheck` | Ejecuta `tsc --noEmit` para validar que no existan errores de tipos TypeScript. |
| `npm run build` | Ejecuta `tsc --noEmit && vite build` y genera el paquete optimizado de producción en `dist/`. |
| `npm run preview` | Sirve localmente la compilación de producción (`dist/`) para pruebas previas a despliegue. |

---

## 4. Inicio de sesión, los 6 perfiles RBAC y privacidad LOPDP

Como `LOJAGAS_Prototipo_v7.0_Loja_Zamora.html` no incluía pantalla de login, se implementó `/login` (`src/features/iam-access/LoginPage.tsx`) siguiendo el diseño corporativo de `prototipo/Inicio_Sesion_LOJAGAS_Propuesta.html` e integrándolo con el control de acceso basado en roles (RBAC) y la **Ley Orgánica de Protección de Datos Personales (LOPDP)**.

### Formas de ingresar en `/login`

1. **Formulario corporativo simulado (`identity-auth-service`):**
   - Ingresa cualquiera de los correos de prueba de la tabla inferior (o el identificador antes del `@`, ej. `analista`) y la contraseña **`Lojagas2026!`**.
   - El botón **Mostrar / Ocultar** permite revisar la contraseña ingresada.
   - La casilla **Recordar usuario** guarda únicamente el identificador en `localStorage` (`lojagas_remembered_user`); **nunca** guarda contraseñas.
   - El enlace **«¿Olvidaste tu contraseña?»** abre un diálogo informativo sobre el flujo LDAP/AD y muestra las credenciales demo.
2. **Botón «Iniciar con SSO Corporativo (SAML2)»:**
   - Simula la negociación de aserción SAML2 entrando con el perfil de **Gerencia General**.
3. **Acceso rápido demo (6 perfiles RBAC):**
   - Botones de un clic en la parte inferior del login para probar rápidamente cualquier rol sin escribir credenciales.

> **Cambio de perfil y cierre de sesión:** Una vez dentro de la plataforma, haz clic en el **chip de usuario** en la esquina superior derecha para cambiar de perfil al vuelo o pulsar **Cerrar sesión** (también disponible en el módulo *Experiencia y acceso*).

### Tabla de perfiles RBAC y alcance LOPDP

| Perfil | Correo corporativo demo | Contraseña | Nivel LOPDP | Módulos habilitados |
| :--- | :--- | :--- | :--- | :--- |
| **Invitado** | `invitado@lojagas.com.ec` | `Lojagas2026!` | `agregado` | Visión general, Inteligencia territorial, Analítica geoespacial |
| **Gerencia General** | `gerencia@lojagas.com.ec` | `Lojagas2026!` | `financiero` | Visión general, Inteligencia territorial, Analítica geoespacial, Información comercial, Toma de decisiones, Experiencia y acceso |
| **Jefatura Comercial** | `comercial@lojagas.com.ec` | `Lojagas2026!` | `financiero` | Visión general, Inteligencia territorial, Analítica geoespacial, Información comercial, Toma de decisiones, Experiencia y acceso |
| **Analista Comercial** | `analista@lojagas.com.ec` | `Lojagas2026!` | `operativo` | Todos los 7 módulos |
| **Operaciones** | `operaciones@lojagas.com.ec` | `Lojagas2026!` | `operativo` | Visión general, Inteligencia territorial, Analítica geoespacial, Información comercial, Integración y calidad, Experiencia y acceso |
| **Administración del Sistema** | `admin@lojagas.com.ec` | `Lojagas2026!` | `financiero` | Todos los 7 módulos |

### Cómo actúa el enmascaramiento LOPDP

El adaptador del Gateway simulado (`src/services/api/mockGatewayAdapter.ts`) aplica los recortes de privacidad **antes** de entregar los datos a los componentes React:

- **`agregado` (Invitado):** oculta RUC, razón social individual, cédulas de conductores, ranking individual de distribuidores y saldos de cartera; muestra cifras consolidadas y bandas porcentuales (`40 a <50 %`).
- **`operativo` (Analista Comercial / Operaciones):** muestra detalle operativo de bodegas, cupos por producto y flota; enmascara parcialmente RUC y cédulas de conductores (excepto `admin` en cédulas) y mantiene los saldos financieros como `Reservado (LOPDP)`.
- **`financiero` (Gerencia / Jefatura / Administración):** acceso completo a detalle comercial, cupos, flota y saldos adeudados de cartera por distribuidor.

---

## 5. Cómo funciona por dentro (Arquitectura y tecnologías)

### Stack tecnológico (alineado a `Inf_Prototipo.md`)

- **React 18.3 + TypeScript 5.7 + Vite 6:** SPA modular con *code-splitting* automático mediante `React.lazy()` y `<Suspense>` para los 7 módulos y el login.
- **MapLibre GL JS 4.7 + Deck.gl 9.1 (`MapboxOverlay`):** renderizado WebGL de polígonos ADM1 (`GeoJsonLayer`), bodegas geolocalizadas (`ScatterplotLayer`), áreas de influencia de 7,5 km y mapa de calor (`HeatmapLayer`), con `ErrorBoundary` y detección WebGL hacia respaldo SVG (`RegionalSvgMap`).
- **Recharts 2.15:** gráficos de barras, tortas y dispersión para indicadores comerciales, calidad y decisiones.
- **Zustand 5:** manejo de estado global en 3 stores:
  - `useAuthStore`: sesión JWT simulada en `sessionStorage` (OWASP).
  - `useFilterStore`: barra de filtros dinámicos compartida (`CU-6.1`).
  - `useUiStore`: drawer lateral de bodega, toasts, anuncios `aria-live` y preferencias WCAG 2.2 AA.
- **TanStack React Query 5 + Axios 1.7:** consumo unificado hacia `gatewayClient` con caché (`staleTime`), `keepPreviousData`, encabezados `Authorization` / `X-User-Role` y cancelación automática de peticiones previas vía `AbortSignal`.
- **Tailwind CSS 3.4 + Lucide React:** sistema visual fiel a los tokens de marca LOJAGAS (`#1E3264`, `#009DC0`, `#F4A713`, `#F5F7FB`, `#19263E`) y contrastes WCAG 2.2 AA (`#006C82`, `#53647A`, `#73500D`).

### Flujo de datos (arquitectura)

```text
[Odoo XLSX (10 hojas) + CSV (134 bodegas) + HTML v7.0 GeoJSON/SVG]
                         │
                         ▼  (npm run import-data)
          [scripts/import-odoo-data.mjs]
       (punto-en-polígono + aserciones CUT v7.0)
                         │
                         ▼
   [src/data/odooSnapshot.json + geography.json]
                         │
                         ▼
 [src/services/api/mockGatewayAdapter.ts]  ◄── Simula los 7 microservicios + RBAC/LOPDP
                         │
                         ▼
     [src/services/api/gatewayClient.ts]   ◄── Cliente Axios único (JWT + AbortSignal)
                         │
                         ▼
    [src/services/api/endpoints.ts]        ◄── Hooks TanStack React Query
                         │
            ┌────────────┴────────────┐
            ▼                         ▼
   [Zustand Stores]        [7 Módulos React Lazy]
(Auth / Filtros / UI)     (Mapas WebGL / Recharts / Tablas)
```

### Estructura de carpetas dentro de `web-gateway/`

```text
web-gateway/
├── scripts/
│   └── import-odoo-data.mjs       # Script de ingesta XLSX/CSV + validación contra v7.0
├── src/
│   ├── assets/                    # Logos SVG extraídos (blanco y a color)
│   ├── components/
│   │   ├── brand/                 # LojagasLogo.tsx
│   │   ├── filters/               # DynamicFilterBar.tsx (CU-6.1)
│   │   ├── layout/                # AppShell.tsx, ModuleHero.tsx
│   │   ├── map/                   # GeoMapViewer.tsx, RegionalSvgMap.tsx, WarehouseDrawer.tsx
│   │   └── ui/                    # Button, Card, Badge, KpiCard, ModalDialog, ToastHost, etc.
│   ├── data/                      # geography.json y odooSnapshot.json (generados)
│   ├── features/
│   │   ├── overview/              # OverviewPage.tsx (Visión general)
│   │   ├── data-integration/      # DataIntegrationPage.tsx (CU-4.1–4.3)
│   │   ├── commercial-analytics/  # CommercialAnalyticsPage.tsx (CU-3.1–3.3)
│   │   ├── map-viewer/            # MapViewerPage.tsx (CU-2.1–2.3)
│   │   ├── territorial-intel/     # TerritorialIntelPage.tsx (CU-1.1–1.3)
│   │   ├── decision-support/      # DecisionSupportPage.tsx (CU-5.1–5.3)
│   │   └── iam-access/            # LoginPage.tsx y AccessPage.tsx (CU-6.1–6.3)
│   ├── services/api/              # gatewayClient.ts, mockGatewayAdapter.ts, endpoints.ts
│   ├── shared/                    # Contratos TS, RBAC, JWT helper, LOPDP, formateo y CSV seguro
│   ├── stores/                    # useAuthStore.ts, useFilterStore.ts, useUiStore.ts
│   ├── App.tsx                    # Enrutamiento protegido + React.lazy()
│   ├── index.css                  # Tokens CSS LOJAGAS + Tailwind + modos WCAG
│   └── main.tsx                   # Punto de entrada React
├── .env.example                   # Plantilla de variables de entorno
├── package.json
└── README.md
```

### Datos reales de Odoo integrados y saneamiento GIS

El script `scripts/import-odoo-data.mjs` procesa el corte del **14 de diciembre de 2026** y valida automáticamente estas cifras exactas:

- **Listado de distribuidores:** `106` filas (`105` RUCs únicos; `1` fila duplicada correspondiente al RUC `1900884618001` con HTTP `409`).
- **Distribuidores con recursos (HTTP 200):** `104` clientes completos.
- **Bodegas registradas:** `134` en total:
  - `91` geolocalizadas dentro de **Loja**.
  - `13` geolocalizadas dentro de **Zamora Chinchipe**.
  - `10` con coordenadas anómalas o fuera de polígono (`6` con signo invertido / fuera de límites y `4` sin separador decimal). **Estas 10 se excluyen del render WebGL para evitar errores de proyección Mercator** y se muestran en las tablas de excepciones y calidad.
  - `20` sin ubicación informada en Odoo (`Tiene ubicacion = No`).
- **Cupos:** `100` cupos de distribuidor (`98` conciliados con consumo exacto de **`48,58 %`**, banda `40 a <50 %`, más `2` con descuadre) y `235` líneas de cupo por bodega y producto (`4` productos GLP: `P-CILI-D15`, `P-CILI-N15`, `P-CILI-N45`, `P-CILI-MC15`; `3` descuadres a nivel bodega).
- **Flota y cartera:** `136` vehículos distintos (`208` asignaciones), `228` conductores distintos (`327` asignaciones) y `104` estados de cuenta (`75` desgloses por bodega, `2` sin bodega coincidente).

---

## 6. Guía de funcionalidades por módulo

### Controles transversales en toda la app
- **Barra de filtros dinámicos (`DynamicFilterBar` — CU-6.1):** filtra por Provincia (`Ambas`, `Loja`, `Zamora Chinchipe`), Cantón/Localidad, Modalidad (`cupo` / `meta`), Producto GLP y, dentro de *«Más filtros»*, Estado operativo, Período (`2026-12`) y Búsqueda libre. El filtro se conserva al cambiar de pantalla y muestra chips removibles.
- **Ficha lateral de bodega (`WarehouseDrawer`):** al hacer clic en una bodega en cualquier mapa o tabla se abre un panel derecho con su estado operativa/bloqueo, motivo de bloqueo, código y advertencias ARCH, barras de consumo por producto, vehículos/conductores asociados y cartera (según RBAC).

### Los 7 módulos
1. **Visión general (`/`):** KPIs ejecutivos del corte, tarjetas de acceso rápido según rol y gráfico comparativo por provincia y modalidad.
2. **Integración y calidad (`/integracion` — `CU-4.1–4.3`):** pipeline de 4 etapas de extracción Odoo, estado de Ambiente 1 (fallido) vs Ambiente 2 (HTTP 200), tabla de los 8 controles de calidad, gráfico de incidencias e inspector con 5 pestañas (*Anomalías geográficas*, *Descuadres de cupo*, *Errores HTTP 409*, *Alertas ARCH* y buscador de los **79 campos API de Odoo**).
3. **Información comercial (`/comercial` — `CU-3.1–3.3`):** métricas de consumo de cupos, gráficos Recharts por producto GLP, modalidad, cartera y Top distribuidores, tablas de cupos/recursos y tabla ordenable/paginada de bodegas con botón **Exportar CSV** (protegido contra *CSV Injection*).
4. **Analítica geoespacial (`/mapa` — `CU-2.1–2.3`):** visor GIS **MapLibre GL + Deck.gl** con toggles de capas (Polígonos ADM1, Bodegas, Áreas de influencia de 7,5 km), selector de modo (**Mapa WebGL**, **Mapa SVG accesible** o **Solo tabla `T-03`**), tabla comparativa provincial y resumen de excepciones geográficas.
5. **Inteligencia territorial (`/territorial` — `CU-1.1–1.3`):** mapa de calor (`HeatmapLayer`) ponderado por cupo asignado, KPI de bodegas en el ámbito seleccionado, tabla provincial y gráfico apilado de bodegas activas vs bloqueadas por cantón.
6. **Toma de decisiones (`/decisiones` — `CU-5.1–5.3`):** simulador multicriterio con 4 deslizadores de ponderación que recalculan en vivo el ranking cantonal, gráfico de dispersión (*Cupo asignado vs % utilización*), evidencia provincial, insumos pendientes y tarjetas de recomendaciones priorizadas (`ai-recommendation-engine`).
7. **Experiencia y acceso (`/acceso` — `CU-6.1–6.3`):** detalle de sesión y token, cambio rápido de perfil, matriz completa de permisos RBAC, tabla de trazabilidad Front-end → Backend (`UX-01`) y 3 interruptores de accesibilidad WCAG 2.2 AA (*Alto contraste*, *Reducir movimiento* e *Interfaz compacta*).

---

## 7. Cómo conectar el backend real o actualizar los datos de Odoo

### Variables de entorno (`.env`)

Copia `PROTOTIPO FRONTEND/web-gateway/.env.example` a `.env` dentro de `web-gateway/` si deseas personalizar la conexión:

```env
# URL base del API Gateway real (pasa por lightweight-proxy -> api-gateway)
VITE_API_GATEWAY_URL=/api/v1

# true = usa el adaptador simulado con los datos reales de Odoo
# false = envía todas las peticiones HTTP reales a VITE_API_GATEWAY_URL
VITE_USE_MOCK_GATEWAY=true

# Token opcional de Mapbox GL JS; si queda vacío usa CARTO Positron + respaldo offline/SVG
VITE_MAPBOX_TOKEN=
```

### Contratos de endpoints esperados en el API Gateway real

Cuando pongas `VITE_USE_MOCK_GATEWAY=false`, el frontend enviará peticiones `Axios` (con `Authorization: Bearer <token>` y `X-User-Role`) a:

| Método y Ruta | Servicio Backend (`Inf_Prototipo.md`) | Uso |
| :--- | :--- | :--- |
| `POST /auth/login` | `identity-auth-service` | Autenticación con usuario/correo y contraseña |
| `POST /auth/sso` | `identity-auth-service` | Inicio de sesión SSO / SAML2 |
| `POST /auth/demo` | `identity-auth-service` | Emisión de sesión para perfil de demostración |
| `GET /commercial/overview` | `commercial-info-service` | KPIs y resumen inicial |
| `GET /commercial/analytics` | `commercial-info-service` | Cupos, productos, cartera, ranking y tabla comercial |
| `GET /gis/geography` | `geocoding-maps-service` | Polígonos GeoJSON provinciales |
| `GET /gis/warehouses` | `spatial-analytics-gis-service` | Bodegas geolocalizadas filtradas y excepciones |
| `GET /gis/warehouses/:id` | `spatial-analytics-gis-service` | Ficha completa para `WarehouseDrawer` |
| `GET /territorial/coverage` | `territorial-intelligence-service` | Concentración por cantón y puntos de mapa de calor |
| `GET /integration/status` | `loja-gas-api-consumer-service` | Estado de conectores Odoo, calidad y esquema API |
| `GET /decisions/analysis` | `decision-support-service` / `ai-recommendation-engine` | Métricas cantonales y recomendaciones |

### Cómo actualizar los datos si Odoo entrega un nuevo archivo

1. Reemplaza `lojagas_datos_20261214_1810.xlsx` y `lojagas_bodegas_20261214_1810.csv` (o actualiza las rutas en `scripts/import-odoo-data.mjs`).
2. Ejecuta `npm run import-data` dentro de `web-gateway/`.
3. Si las cifras del nuevo corte cambian respecto al corte del 14/12/2026, actualiza o ajusta las aserciones de validación al final de `scripts/import-odoo-data.mjs`.

---

## 8. Solución de problemas frecuentes (Troubleshooting)

- **Error en Windows PowerShell: `npm.ps1 cannot be loaded because running scripts is disabled`:**  
  Ejecuta `cmd /c "npm run dev"` o habilita scripts para tu usuario actual con `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **El puerto `5173` ya está ocupado:**  
  Vite abrirá automáticamente el siguiente puerto libre (ej. `5174`) o puedes forzar otro con `npm run dev -- --port 3000`.
- **No tengo conexión a internet y no cargan las calles de fondo en el mapa:**  
  Es normal si estás offline; las capas vectoriales de Loja, Zamora Chinchipe y los puntos de las bodegas siguen renderizándose sobre fondo `#EFF4F9`, o puedes cambiar con un clic a **«Mapa SVG accesible»** en el módulo *Analítica geoespacial*.
- **La aplicación muestra una sesión anterior o un perfil inesperado:**  
  Pulsa el chip de usuario en la barra superior → **Cerrar sesión**, o limpia `sessionStorage` desde las herramientas de desarrollo del navegador (`F12` → Application → Session Storage).
