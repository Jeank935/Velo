# LOJAGAS Intelligence Studio — `web-gateway` (React)

Prototipo funcional de la **Capa 1: Presentación (`clients/web-gateway`)** para el Sistema de Analítica Geográfica Comercial y Operativa de **LOJAGAS**, basado en:

- [Inf_Prototipo.md](../Inf_Prototipo.md) (stack, arquitectura Modelo 4+1, RBAC, LOPDP, WCAG 2.2 AA y trazabilidad de módulos)
- [LOJAGAS_Prototipo_v7.0_Loja_Zamora.html](../LOJAGAS_Prototipo_v7.0_Loja_Zamora.html) (identidad visual, polígonos GeoJSON de Loja y Zamora Chinchipe, métricas de corte y accesibilidad)
- [Inicio_Sesion_LOJAGAS_Propuesta.html](../../prototipo/Inicio_Sesion_LOJAGAS_Propuesta.html) (pantalla corporativa de inicio de sesión)
- Datos reales extraídos de Odoo ERP: [lojagas_datos_20261214_1810.xlsx](../lojagas_datos_20261214_1810.xlsx) y [lojagas_bodegas_20261214_1810.csv](../lojagas_bodegas_20261214_1810.csv)

## Stack Tecnológico

- **React 18 + TypeScript + Vite** (con *lazy loading* de los 7 módulos vía `React.lazy`)
- **MapLibre GL JS + Deck.gl** (`GeoJsonLayer`, `ScatterplotLayer`, `HeatmapLayer` y respaldo automático al mapa SVG provincial accesible `T-03`)
- **Recharts** para visualización comercial, calidad e inteligencia territorial
- **Zustand** para estado global de sesión (`useAuthStore`), filtros dinámicos compartidos CU-6.1 (`useFilterStore`) y UI/accesibilidad (`useUiStore`)
- **TanStack React Query + Axios** hacia un **API Gateway simulado** (`mockGatewayAdapter`) con cancelación vía `AbortSignal`, control RBAC y enmascaramiento LOPDP en servidor simulado
- **Tailwind CSS** con tokens corporativos (`#1E3264`, `#009DC0`, `#F4A713`, `#F5F7FB`, `#19263E`) y contraste WCAG 2.2 AA

## Instalación y ejecución

```bash
cd "PROTOTIPO FRONTEND/web-gateway"
npm install
npm run import-data   # Regenar snapshot JSON desde XLSX/CSV y verificar cifras contra v7.0
npm run dev           # Servidor de desarrollo Vite
```

Para compilar a producción y verificar tipos:

```bash
npm run typecheck
npm run build
npm run preview
```

## Credenciales de prueba (API Gateway simulado)

Todos los perfiles aceptan la contraseña demo **`Lojagas2026!`** o ingreso directo con los botones de **Acceso rápido demo (6 perfiles RBAC)** en `/login`:

| Perfil | Usuario / Correo | Nivel LOPDP | Vistas habilitadas |
| :--- | :--- | :--- | :--- |
| **Invitado** | `invitado@lojagas.com.ec` | `agregado` | Visión general, Territorial, Geoespacial |
| **Gerencia General** | `gerencia@lojagas.com.ec` | `financiero` | Visión general, Territorial, Geoespacial, Comercial, Decisiones, Acceso |
| **Jefatura Comercial** | `comercial@lojagas.com.ec` | `financiero` | Visión general, Territorial, Geoespacial, Comercial, Decisiones, Acceso |
| **Analista Comercial** | `analista@lojagas.com.ec` | `operativo` | Todos los 7 módulos |
| **Operaciones** | `operaciones@lojagas.com.ec` | `operativo` | Visión general, Territorial, Geoespacial, Comercial, Calidad, Acceso |
| **Administración del Sistema** | `admin@lojagas.com.ec` | `financiero` | Todos los 7 módulos |

## Variables de entorno (`.env`)

Ver [.env.example](./.env.example):

- `VITE_API_GATEWAY_URL`: URL base del API Gateway real cuando se conecte al backend (`/api/v1` por defecto).
- `VITE_USE_MOCK_GATEWAY`: `true` (por defecto) usa los datos reales de Odoo empaquetados en `src/data/odooSnapshot.json`; `false` envía las peticiones HTTP reales al Gateway.
- `VITE_MAPBOX_TOKEN`: Token opcional de Mapbox GL JS; si está vacío usa teselas CARTO Positron con respaldo offline y SVG.
