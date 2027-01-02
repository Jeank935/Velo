# ApiAnalitica

API del dashboard de analítica geográfica de Lojagas. NestJS 12 con PostgreSQL y PostGIS, siguiendo el diseño de [AporteBackend.md](../../AporteBackend.md) y el modelo de [data/postgresql-spatial/propuesta-backend](../../data/postgresql-spatial/propuesta-backend).

- Prefijo: `/api/v1`. Documentación OpenAPI interactiva en `/api/docs` (JSON en `/api/docs-json`).
- Filtros comunes: `provincia` y `canton` (códigos DPA del INEC, p. ej. Loja `11`, Zamora Chinchipe `19`), `producto` y `periodo` (`AAAA-MM`). Sin período se usa el último con datos.
- Cada respuesta se limita al territorio asignado al usuario en `acceso.usuario_territorio`.

## Endpoints

| Método y ruta | Pantalla | Acceso | Respuesta |
|---|---|---|---|
| `GET /health` | — | Público | Estado de la API y la base |
| `GET /access/me` | Todas | Con sesión | Tipo de cuenta, módulos visibles y territorio |
| `GET /access/profiles` | Usuarios y perfiles | Administrador | Vistas de cada tipo de cuenta |
| `GET /access/users` | Usuarios y perfiles | Administrador | Cuentas con rol, territorio, estado y último acceso |
| `POST /access/users` | Usuarios y perfiles | Administrador | Registra una cuenta (se vincula por correo en su primer inicio de sesión) |
| `PATCH /access/users/{id}` | Usuarios y perfiles | Administrador | Cambia nombre, rol, territorio o estado |
| `GET /catalog/filters` | Todas | Módulo home | Provincias, cantones, productos y períodos para los filtros |
| `GET /performance/dashboard/executive` | Inicio | Módulo home | Fecha de corte, distribuidores, bodegas, bodegas en el mapa, competencia y plantas |
| `GET /territorial/coverage?nivel=provincia\|canton` | M1, M5 | Módulo m1 | Presencia por zona; en cantón también cobertura, brecha y demanda |
| `GET /territorial/data-quality/unlocated` | M4 | Módulo m4 | Bodegas sin ubicación o fuera de la región |
| `GET /geo/layers` | M2 | Módulo m2 | Capas disponibles |
| `GET /geo/layers/{bodegas\|competencia\|plantas\|provincias\|cantones}` | Mapa | Módulo m2 | GeoJSON para MapLibre |
| `GET /distributors` | M3 | Módulo m3 | Distribuidores con bodegas y consumo, paginado por cursor |
| `GET /distributors/{id}` | Ficha | Módulo m3 | Distribuidor, bodegas y cupos del período |
| `GET /performance/quotas` | M3 | Módulo m3 | Cupos por producto y consumo sobre asignado (%) |
| `GET /quality/summary` | M4 | Módulo m4 | Incidencias por tipo y estado |
| `GET /quality/issues` | M4 | Módulo m4 | Bandeja de incidencias |
| `PATCH /quality/issues/{id}` | M4 | Administrador | Marca una incidencia como revisada, corregida o descartada |
| `GET /quality/sync-runs` | M4 | Módulo m4 | Bitácora de sincronizaciones |
| `GET /recommendations` | M5 | Módulo m5 | Recomendaciones por cantón (brecha, demanda, puntaje base) |
| `GET /export/reports/bodegas.csv` | Exportar | Con sesión | CSV de bodegas con los filtros activos |
| `POST /geocoding/jobs` | M4 | Administrador | Ubica con Nominatim las bodegas sin coordenadas (202) |
| `GET /geocoding/jobs/{id}` | M4 | Administrador | Avance del trabajo |

Toda ruta, salvo `/health`, requiere sesión: sin token responde 401 y con un rol sin permiso, 403. Los tipos de cuenta siguen la [Vista de Escenarios](https://github.com/Jeank935/Velo/wiki/1-Vista-de-Escenarios):

| Tipo de cuenta | Módulos | Alcance |
|---|---|---|
| Analista BI | Inicio, M1 territorial, M2 geoespacial, M3 comercial, M5 decisiones | Toda la región |
| Jefe de Distribución | Los mismos que el Analista | Solo su territorio asignado |
| Administrador del sistema | Inicio, M4 integración y calidad, M6 usuarios y perfiles | Toda la región |

### MapLibre

Las capas se cargan directamente como fuentes GeoJSON:

```js
map.addSource('bodegas', {
  type: 'geojson',
  data: '/api/v1/geo/layers/bodegas?provincia=11',
  cluster: true,
});
```

El mapa base no viene de esta API: usar OpenFreeMap o un PMTiles de Protomaps, ambos gratuitos.

## Desarrollo local

Requisitos: Node 24 y Docker.

```bash
cp .env.example .env              # y completa AUTH_DEV_SECRET (openssl rand -base64 32)
npm install
docker compose up -d db           # PostGIS en el puerto 5433, con el modelo, provincias y usuarios de prueba
npm run start:dev                 # API en http://localhost:8082/api/v1
npm run token -- dev-admin        # token de prueba (dev-analista, dev-jefe, dev-admin)
```

```bash
curl -H "Authorization: Bearer $(npm run -s token -- dev-admin)" http://localhost:8082/api/v1/access/me
```

El usuario `dev-jefe` solo ve Zamora Chinchipe, para probar el filtro territorial.

El prototipo en [prototipo/index.html](prototipo/index.html) usa una simulación de estos mismos endpoints con datos ficticios: se abre directamente en el navegador.

Para levantar todo en contenedores: `docker compose up -d --build`.

La base empieza sin datos comerciales: los carga ProcesoSincronizacion desde la API de Odoo.

## Autenticación

La API no emite tokens ni guarda contraseñas: eso lo hace el proveedor de identidad que define el rol de seguridad. En producción verifica sus JWT (`AUTH_JWKS_URL`, `AUTH_ISSUER`, `AUTH_AUDIENCE`). El rol y el territorio se leen de `acceso.usuario` en cada petición, buscando el `sub` del token, y no de los claims. Una cuenta que el Administrador registra por correo se vincula a su `sub` en el primer inicio de sesión (claim `email`). `AUTH_DEV_SECRET` solo se acepta fuera de producción.

## Estructura

| Carpeta en `src/` | Componente de AporteBackend.md |
|---|---|
| `api-gateway/` | APIGateway: JWT, permisos por rol y territorio, usuarios y auditoría |
| `territorial/` | ServicioTerritorial: cobertura y capas del mapa |
| `distribuidores/` | ServicioDistribuidores |
| `rendimiento-zonas/` | ServicioRendimientoZonas: tablero, cupos y filtros |
| `calidad/` | Calidad y bitácora de sincronización (M4) |
| `recomendaciones/` | ServicioRecomendaciones |
| `exportacion/` | ServicioExportacion |
| `geocodificacion/` | ServicioGeocodificacion (Nominatim) |
| `repositorio-analitico/` | RepositorioAnalitico: conexión y consultas parametrizadas |
