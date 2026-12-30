# Modelo de datos del back-end (propuesta)

Borrador de `BaseDatosAnalitica` para revisar con el rol de base de datos. El script completo está en [modelo.sql](modelo.sql) (PostgreSQL 16 con PostGIS 3, coordenadas WGS84).

El modelo toma como unidad de análisis las **bodegas** y los **cantones**, porque las fuentes disponibles no incluyen clientes ni ventas en dólares. La demanda se estima con los hogares del censo y la oferta con el cupo consumido de cada bodega.

## Esquemas

| Esquema | Contenido | Módulos del prototipo |
|---|---|---|
| `territorio` | Provincias, cantones y parroquias con sus límites, y demografía del censo | Filtros Provincia y Cantón, mapa de cantones |
| `comercial` | Empresas, plantas, distribuidores, bodegas, productos y cupos mensuales | Inicio, M1, M2 y M3 |
| `operacion` | Sincronizaciones, incidencias de calidad y geocodificación | M4 |
| `acceso` | Roles, módulos por rol, usuarios, territorio asignado y auditoría | Login y M6 |
| `analitica` | Oferta e indicadores por cantón, y recomendaciones | M1 y M5 |

## Diagrama entidad-relación

```mermaid
erDiagram
    provincia ||--o{ canton : contiene
    canton ||--o{ parroquia : contiene
    parroquia ||--o{ demografia_parroquia : tiene
    empresa ||--o{ planta : opera
    empresa |o--o{ distribuidor : agrupa
    distribuidor ||--o{ bodega : tiene
    canton |o--o{ bodega : ubica
    parroquia |o--o{ bodega : ubica
    bodega ||--o{ cupo_mensual : registra
    producto ||--o{ cupo_mensual : mide
    sincronizacion |o--o{ cupo_mensual : carga
    sincronizacion |o--o{ incidencia_calidad : detecta
    rol ||--o{ rol_modulo : habilita
    rol ||--o{ usuario : asigna
    usuario ||--o{ usuario_territorio : ve
    usuario |o--o{ auditoria : registra
    usuario |o--o{ incidencia_calidad : revisa
    usuario |o--o{ geocodificacion_trabajo : crea
    canton ||--o{ recomendacion : recibe
```

## Carga desde cada fuente

| Fuente | Tablas | Transformación en la etapa de Validación |
|---|---|---|
| API Odoo `GET /distribuidores` y `/distribuidores/{ruc}/recursos` | `distribuidor`, `bodega`, `producto`, `cupo_mensual` | Corregir signos invertidos y números sin punto decimal. Registrar como incidencia lo que no se pueda corregir. Asignar cantón y parroquia con `ST_Contains`. |
| `plantas_envasado_ecuador.json` | `empresa`, `planta` | Convertir la descripción a `distancia_km` y `tiempo_horas`. |
| `distribuidores_competencia.json` | `distribuidor`, `bodega` (una por distribuidor) | Vincular ENI con el catálogo de empresas. Quitar nombres y teléfonos personales de la descripción. |
| geoBoundaries o cartografía del INEC | `provincia`, `canton`, `parroquia` | Usar los códigos DPA del INEC como clave. |
| INEC Censo 2022 | `demografia_parroquia` | Población y hogares por parroquia. |

**Datos que no se guardan.** La API también devuelve vehículos, conductores (nombre y cédula) y estado de cuenta. El prototipo no los usa, así que se descartan en la Extracción, siguiendo el principio de minimización de la LOPDP.

## Indicadores (`analitica.mv_indicador_canton`)

| Indicador | Cálculo |
|---|---|
| `cobertura` | kg consumidos por hogar del cantón frente al promedio regional del mismo mes. 100 significa igual o mayor al promedio. |
| `brecha` | 100 − cobertura |
| `demanda` | Hogares del cantón frente al cantón con más hogares (0 a 100) |
| `bodegas_lojagas`, `bodegas_competencia` | Presencia de cada uno en el cantón |

El front-end calcula el puntaje del simulador de M5 como `brecha × peso + demanda × (1 − peso)`. `MotorRecomendacion` guarda en `analitica.recomendacion` el puntaje base (peso 50/50), el tipo de recomendación y su explicación.

Las vistas materializadas se refrescan al terminar cada sincronización con `REFRESH MATERIALIZED VIEW CONCURRENTLY`.

## Limitaciones

- El consumo se atribuye al cantón donde está la bodega, aunque una bodega puede abastecer a cantones vecinos.
- El histórico de cupos empieza con la primera sincronización, salvo que la API permita consultar meses anteriores.
- La competencia solo aporta presencia; no hay volumen de ventas de otras empresas.

## Por acordar con base de datos

1. Si las migraciones viven en `data/postgresql-spatial/` y este script pasa a ser la primera.
2. La fuente de los límites cantonales y parroquiales: geoBoundaries o la cartografía del INEC.
3. La fórmula de cobertura y la frecuencia de refresco de las vistas.
