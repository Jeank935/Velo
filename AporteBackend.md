# Back-end del Sistema de Analítica Geográfica Comercial y Operativa

El proyecto es un dashboard informativo con datos geográficos para una empresa de venta de gas licuado, que toma sus datos de Odoo ERP. Este documento resume el diseño del back-end, la parte del sistema que recibe las consultas del dashboard, prepara la información y la entrega de forma segura. El prototipo actual del repositorio está hecho en Velo y esta estructura corresponde a la arquitectura prevista.

## Responsabilidades del rol

- Dividir el back-end en servicios independientes con NestJS.
- Definir WSO2 API Manager como puerta de entrada única y protegida.
- Diseñar la conexión con Odoo y con los servicios externos sin afectar el sistema de la empresa.
- Acordar con front-end, base de datos y seguridad el intercambio de datos y el control de acceso.

## Decisiones de arquitectura

| Decisión | Elección | Justificación |
|---|---|---|
| Puerta de entrada | WSO2 API Manager | Recibe todas las peticiones, comprueba la autorización, limita el uso excesivo y publica las APIs para el front-end. |
| Servicios | NestJS | Organiza el código en módulos, es fácil de mantener y usa el mismo lenguaje que el front-end. |
| Contenedores | Docker | Cada servicio va en su propio contenedor y funciona igual en cualquier computador, servidor propio o nube. |
| Base de datos | PostgreSQL con PostGIS | Un solo motor con una sección de datos por servicio y soporte para consultas de mapas. |
| Tareas largas | Proceso en segundo plano | Las actualizaciones con Odoo se hacen aparte para que el usuario no espere y Odoo no se vea afectado. |
| Seguridad | Tokens de acceso | WSO2 rechaza los accesos inválidos y cada servicio revisa el rol y la zona del usuario. |

## Arquitectura

```mermaid
flowchart TD
    users[Usuarios web y móviles] --> proxy[Proxy ligero]
    proxy --> spa[Front-end SPA]
    proxy --> idp[Identity Server]
    idp --- ldap[LDAP o AD]
    spa --> gw[WSO2 API Manager]
    gw -. valida token .-> idp
    subgraph be[Servicios NestJS en Docker]
        terr[territorial-service]
        geo[geospatial-service]
        com[commercial-service]
        dec[decision-service]
        integ[integration-service]
        acc[access-service]
    end
    gw --> terr
    gw --> geo
    gw --> com
    gw --> dec
    gw --> integ
    gw --> acc
    terr --> db[PostgreSQL con PostGIS]
    geo --> db
    com --> db
    dec --> db
    integ --> db
    acc --> db
    dec --> ai[Motor de recomendaciones con IA]
    integ --> odoo[Odoo ERP]
    integ --> ext[Geocodificación y fuentes de competidores]
```

## Servicios

| Servicio | Qué hace | Casos de uso | Depende de |
|---|---|---|---|
| territorial-service | Cobertura, concentración de clientes y competencia por zona | CU-1.1 a 1.3 | Base de datos |
| geospatial-service | Mapas y análisis espaciales | CU-2.1 a 2.3 | Base de datos |
| commercial-service | Ventas, clientes y distribuidores | CU-3.1 a 3.3 | Base de datos |
| decision-service | Indicadores, zonas de expansión y tablero ejecutivo | CU-5.1 a 5.3 y 6.2 | Base de datos y motor de recomendaciones |
| integration-service | Datos de Odoo, ubicación de direcciones y calidad de datos | CU-4.1 a 4.3 | Odoo y servicios externos |
| access-service | Perfiles y zona visible para cada rol | CU-6.1 y 6.3 | Identity Server y base de datos |

Solo el servicio de integración consulta sistemas externos y solo el servicio de decisiones usa el motor de recomendaciones. Todo el tráfico externo pasa por WSO2.

## Flujos principales

**Consulta de un mapa filtrado**

```mermaid
sequenceDiagram
    participant FE as Front-end
    participant GW as WSO2
    participant GS as geospatial-service
    participant DB as PostGIS
    FE->>GW: Pide un tile del mapa con filtros y token
    GW->>GW: Valida token, limita uso y revisa caché
    GW->>GS: Reenvía la petición con rol y zona
    GS->>GS: Verifica rol y zona, valida filtros
    GS->>DB: Consulta espacial con filtros y recorte por zona
    DB-->>GS: Tile vectorial
    GS-->>GW: Respuesta con caché
    GW-->>FE: Tile para el visor
```

**Sincronización con Odoo**

```mermaid
sequenceDiagram
    participant AD as Administrador o tarea programada
    participant IS as integration-service
    participant OD as Odoo
    participant GE as Geocodificación
    participant DB as PostgreSQL
    AD->>IS: Dispara la sincronización y recibe 202 con jobId
    IS->>OD: Lee solo los registros nuevos o modificados
    OD-->>IS: Registros incrementales
    IS->>DB: Guarda sin duplicar por id de Odoo
    IS->>GE: Ubica direcciones nuevas con máximo 1 petición por segundo y caché
    GE-->>IS: Coordenadas o sin resultado
    IS->>DB: Guarda ubicación, marca las no ubicadas y refresca resúmenes
    IS-->>AD: Resumen y reporte de direcciones sin ubicar
```

## API

Las rutas llevan el prefijo `/api/v1` y todas las consultas aceptan los filtros comunes `provincia`, `canton`, `zona`, `producto`, `distribuidor`, `periodo` y `tipoCliente`. Cada respuesta se limita al territorio del rol del usuario: Analista Comercial, Jefe Comercial, Gerente General o Administrador.

| Servicio | Base | Rutas principales |
|---|---|---|
| territorial-service | `/territorial` | `coverage`, `concentration/heatmap`, `concentration/hotspots`, `competitors`, `competition/comparison`, `competition/disputed-zones` |
| geospatial-service | `/geo` | `layers`, `tiles/{capa}/{z}/{x}/{y}.pbf`, `analysis/density`, `analysis/low-coverage`, `analysis/influence-areas`, `analysis/cross`, `features` |
| commercial-service | `/commercial` | `sales`, `sales/ranking`, `customers`, `customers/consumption`, `distributors`, `distributors/{id}/sales` |
| decision-service | `/decision` | `indicators`, `indicators/compare`, `expansion/zones`, `expansion/priorities`, `positioning`, `dashboard/executive`, `recommendations` |
| integration-service | `/integration` | `odoo/sync`, `odoo/config`, `geocoding/jobs`, `boundaries/import`, `competitors/import`, `data-quality/unlocated` |
| access-service | `/access` | `profiles`, `profiles/{id}/scope`, `me` |

Cada servicio genera su especificación OpenAPI con `@nestjs/swagger` y se importa en WSO2, de modo que el front-end ve exactamente lo que ofrece el servidor.

## Estructura propuesta del repositorio

```text
lojagas-backend/
├── apps/
│   ├── territorial-service/
│   ├── geospatial-service/
│   ├── commercial-service/
│   ├── decision-service/
│   ├── integration-service/
│   └── access-service/
├── libs/
│   ├── auth/        guards de rol y zona
│   ├── common/      filtros, paginación, errores y logs
│   ├── geo/         utilidades PostGIS y GeoJSON
│   ├── database/    conexión y migraciones
│   └── contracts/   DTO compartidos
├── api-specs/       OpenAPI para WSO2
├── deploy/          Dockerfiles y docker-compose
└── test/            pruebas e2e
```

## Despliegue

Cada servicio se empaqueta con Docker y en el computador del equipo todo se levanta con `docker-compose`. Siguiendo el diagrama de referencia, el sistema puede instalarse en servidores propios o en la nube con la misma estructura: proxy, WSO2, servicios y base de datos. Odoo, el directorio de usuarios y los servicios externos quedan fuera. Las claves se entregan como variables de entorno y cada servicio expone una ruta `/health` para comprobar que funciona.

## Calidad y seguridad

| Atributo | Medida del back-end | Meta |
|---|---|---|
| Rendimiento | Mapas enviados por piezas, índices espaciales, resúmenes calculados con anticipación y memoria temporal | Menos de 2 segundos con 10 000 puntos y menos de medio segundo al cambiar filtros |
| Integridad y desacoplamiento | Actualización en segundo plano, lectura solo de datos nuevos y acceso de solo lectura a Odoo | Cero caídas de Odoo y actualización cada hora |
| Seguridad | Verificación del token en WSO2, control por rol y zona en cada servicio, validación de datos y límite de peticiones | Cada rol ve solo su territorio |
| Usabilidad | Respuestas y errores con formato uniforme y los mismos filtros en todas las consultas | 90 % de las tareas sin apoyo de TI |

## Estándares ISO de referencia

| Estándar | Aplicación en el back-end |
|---|---|
| ISO/IEC/IEEE 42010 | Describir la arquitectura mediante vistas, como el modelo 4+1 |
| ISO/IEC 25010 | Modelo de calidad: rendimiento, seguridad, mantenibilidad y usabilidad |
| ISO/IEC 27001 | Seguridad de la información: control de acceso por rol y protección de datos |
| ISO/IEC 12207 | Procesos del ciclo de vida del software: desarrollo, pruebas y mantenimiento |
| ISO/IEC 9075 | SQL estándar para las consultas a PostgreSQL |
| ISO 8601 | Formato único de fechas y horas en la API |


