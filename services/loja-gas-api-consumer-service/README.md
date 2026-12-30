# ProcesoSincronizacion

Conector que lee la API de Loja Gas sobre Odoo y los archivos de competencia, valida los datos y los carga en `BaseDatosAnalitica`. Es el único componente que habla con Odoo, siempre en modo de solo lectura. ApiAnalitica y MotorRecomendacion consultan la base, nunca el ERP.

NestJS 12 sin servidor HTTP. Corre a pedido (`--una-vez`) o de forma programada (`SYNC_CRON`, por defecto cada hora).

```
API Loja Gas (Odoo) ──┐
                      ├─► Extracción ─► Validación ─► Carga ─► BaseDatosAnalitica
KML competencia/plantas ┘   src/extraccion  src/validacion  src/carga
```

## Etapas

| Etapa | Qué hace |
|---|---|
| **Extracción** (`src/extraccion`) | `GET /distribuidores` paginado y `GET /distribuidores/{ruc}/recursos` por cada distribuidor, con una pausa de 600 ms para respetar el límite de 120 peticiones por minuto, y reintentos ante el error 429. Lee también los JSON de competencia y plantas de `DATOS_KML_DIR`. Descarta vehículos, conductores y estado de cuenta (minimización de la LOPDP). |
| **Validación** (`src/validacion`) | Corrige coordenadas con el signo invertido o sin punto decimal. Clasifica los productos por segmento y peso. Detecta cupos donde `asignado − consumido ≠ disponible`. Normaliza la distancia de las plantas. Quita la descripción de la competencia, que trae nombres y teléfonos de personas. Cada problema queda como incidencia. |
| **Carga** (`src/carga`) | Hace upserts en una sola transacción y asigna provincia, cantón y parroquia por punto en polígono (PostGIS). Conserva las ubicaciones que se geocodificaron o corrigieron a mano. Una incidencia ya registrada no se repite, y la que la fuente ya resolvió se cierra sola. Al final refresca las vistas de indicadores y registra la corrida en `operacion.sincronizacion`. |

Cada corrida actualiza los cupos del mes que informa Odoo. Los meses anteriores quedan guardados y forman el histórico de consumo.

## Uso

```bash
cp .env.example .env        # completa ODOO_API_URL, ODOO_API_KEY y DATABASE_URL
npm install
npm run sync:prueba         # extrae y valida contra Odoo sin escribir en la base; muestra un resumen
npm run sync                # una corrida completa
npm run start               # queda programada según SYNC_CRON
```

Con Docker, desde `services/api-analitica`:

```bash
docker compose up -d db
docker compose run --rm sincronizacion node dist/main.js --una-vez
```

Si un RUC tiene varios contactos en Odoo, la API responde 409 y pide el código de cliente. Esos códigos se pasan en un CSV `ruc,codigo` mediante `ODOO_CODIGOS_CLIENTE`. Mientras tanto, el distribuidor queda como incidencia `error_fuente` en la bandeja de calidad.

## Resultado contra la API real (corte del 30-12-2026, `sync:prueba`)

| Dato | Cantidad |
|---|---|
| Distribuidores Lojagas con detalle | 104 de 105 (1 requiere código de cliente) |
| Bodegas Lojagas / competencia | 134 / 29 |
| Productos / cupos de bodega | 4 / 235 |
| Plantas de envasado | 21 |
| Coordenadas corregidas / sin ubicación | 4 / 20 |
| Cupos inconsistentes | 3 |

Las credenciales y los archivos de datos quedan fuera del repositorio (`.env` y `API_LOJAGAS/`).
