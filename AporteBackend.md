# Back-end del Sistema de Analítica Geográfica Comercial y Operativa

El proyecto es un dashboard informativo con datos geográficos para una empresa de venta de gas licuado, que toma sus datos de Odoo ERP. Este documento resume el diseño del back-end, la parte del sistema que recibe las consultas del dashboard, prepara la información y la entrega de forma segura. El repositorio contiene un prototipo HTML del front-end y esta estructura corresponde a la arquitectura prevista, representada en el diagrama de despliegue UML.

## Responsabilidades del rol

- Dividir el back-end en tres microservicios: `ApiAnalitica`, `MotorRecomendacion` y `ProcesoSincronizacion`.
- Definir el `APIGateway` interno de `ApiAnalitica` como punto de control de acceso a la API.
- Diseñar la conexión con Odoo y con el geocodificador externo sin afectar el sistema de la empresa.
- Acordar con front-end, base de datos y seguridad el intercambio de datos y el control de acceso.

## Decisiones de arquitectura

| Decisión | Elección | Justificación |
|---|---|---|
| Proxy de entrada | Nginx | Es el único punto público, en el puerto 443. Termina la sesión TLS del navegador y distribuye las solicitudes al front-end y a la API. |
| Control de acceso | APIGateway interno de ApiAnalitica | Valida el JWT, aplica el control por rol y territorio y registra las operaciones para auditoría, sin desplegar un producto aparte. |
| Servicios | NestJS en ApiAnalitica y ProcesoSincronizacion | Organiza el código en módulos, es fácil de mantener y usa el mismo lenguaje que el front-end. |
| Contenedores | Docker | Cada microservicio va en su propio contenedor y funciona igual en cualquier computador, servidor propio o nube. |
| Base de datos | PostgreSQL con PostGIS | Un solo motor con la base `BaseDatosAnalitica` y soporte para consultas de mapas. |
| Tareas largas | ProcesoSincronizacion en segundo plano | Las actualizaciones con Odoo se hacen aparte para que el usuario no espere y Odoo no se vea afectado. |
| Identidad | JWT emitido por el proveedor de identidad | El proveedor de identidad que define el rol de seguridad autentica al usuario y emite el JWT con su rol y su zona. El APIGateway no emite tokens, solo verifica su firma y su vigencia. |
| Seguridad | Tokens JWT, TLS 1.3 y AES-256 | El APIGateway rechaza los accesos inválidos y revisa el rol y la zona del usuario. Las conexiones y los respaldos van cifrados. |

## Arquitectura

```mermaid
flowchart TD
    users[Navegador web del usuario] -->|443| proxy[Proxy de entrada Nginx]
    proxy -->|8080| spa[Frontend web React SPA]
    proxy -->|I01 8082| gw
    subgraph docker[Docker Engine]
        subgraph api[ApiAnalitica]
            gw[APIGateway]
            rec[ServicioRecomendaciones]
            dist[ServicioDistribuidores]
            rend[ServicioRendimientoZonas]
            terr[ServicioTerritorial]
            exp[ServicioExportacion]
            geo[ServicioGeocodificacion]
            repo[RepositorioAnalitico]
        end
        motor[MotorRecomendacion]
        subgraph sync[ProcesoSincronizacion]
            ext[Extracción] --> val[Validación] --> car[Carga]
        end
    end
    gw --> rec
    gw --> dist
    gw --> rend
    gw --> terr
    gw --> exp
    gw --> geo
    geo --> repo
    dist --> repo
    rend --> repo
    terr --> repo
    exp --> repo
    rec -->|I03 8103| motor
    repo -->|I04 5432| db[(PostgreSQL con PostGIS)]
    motor -->|I05 5432| db
    car -->|I06 5432| db
    geo -->|I02 443| geoext[SistemaGeocodificacion externo]
    ext -->|I07 443| odoo[ApiLojaGas en Odoo]
```

## Microservicios

| Microservicio | Qué hace | Depende de |
|---|---|---|
| ApiAnalitica | Atiende las consultas del dashboard y controla el acceso | Base de datos, MotorRecomendacion, geocodificador externo y JWT del proveedor de identidad |
| MotorRecomendacion | Genera recomendaciones por zona con IA | Base de datos |
| ProcesoSincronizacion | Extrae, valida y carga los datos de Odoo | Odoo y base de datos |

### Componentes internos de ApiAnalitica

Los ocho componentes son módulos de la misma imagen Docker.

| Componente | Qué hace | Casos de uso | Depende de |
|---|---|---|---|
| APIGateway | Validación JWT, perfiles, zona visible para cada rol y registro de auditoría | CU-6.1 y 6.3 | Servicios internos |
| ServicioTerritorial | Cobertura, concentración de clientes, competencia por zona, mapas y análisis espaciales | CU-1.1 a 1.3 y 2.1 a 2.3 | RepositorioAnalitico |
| ServicioDistribuidores | Distribuidores y sus ventas | CU-3.1 a 3.3, parte de distribuidores | RepositorioAnalitico |
| ServicioRendimientoZonas | Ventas, clientes, indicadores por zona y tablero ejecutivo | CU-3.1 a 3.3, parte de ventas y clientes. CU-5.1 a 5.3, parte de indicadores. CU-6.2 | RepositorioAnalitico |
| ServicioRecomendaciones | Zonas de expansión, prioridades y recomendaciones | CU-5.1 a 5.3, parte de expansión | MotorRecomendacion |
| ServicioExportacion | Exportación de los resultados consultados | Transversal a las consultas | RepositorioAnalitico |
| ServicioGeocodificacion | Ubicación de las direcciones marcadas sin coordenadas y registro del resultado | CU-4.1 a 4.3, parte de ubicación | SistemaGeocodificacion externo y RepositorioAnalitico |
| RepositorioAnalitico | Consultas parametrizadas y acceso SQL y PostGIS | Soporte interno | Base de datos |

### Etapas de ProcesoSincronizacion

| Etapa | Qué hace | Casos de uso |
|---|---|---|
| Extracción | Lee los datos de Odoo mediante ApiLojaGas, con acceso de solo lectura | CU-4.1 a 4.3, parte de datos de Odoo |
| Validación | Aplica las reglas de calidad y de esquema y marca las direcciones sin coordenadas para ServicioGeocodificacion | CU-4.1 a 4.3, parte de calidad de datos |
| Carga | Escribe los datos validados en la base de datos | CU-4.1 a 4.3, parte de datos de Odoo |

Solo ProcesoSincronizacion consulta Odoo, solo ServicioGeocodificacion consulta el geocodificador externo y solo ServicioRecomendaciones usa MotorRecomendacion. Todo el tráfico de los usuarios entra por el proxy Nginx y toda petición a la API pasa por el APIGateway.

## Interfaces y puertos

| Interfaz | Origen | Destino | Protocolo | Puerto TCP de destino |
|---|---|---|---|---|
| Acceso público | Navegador web | Proxy de entrada | HTTPS con TLS 1.3 | 443 |
| Entrega del front-end | Proxy de entrada | Frontend web | HTTPS con TLS 1.3 | 8080 |
| I01 | Proxy de entrada | APIGateway de ApiAnalitica | HTTPS con TLS 1.3 | 8082 |
| I02 | ServicioGeocodificacion | SistemaGeocodificacion externo | HTTPS con TLS 1.3 | 443 |
| I03 | ServicioRecomendaciones | MotorRecomendacion | HTTPS con TLS 1.3 | 8103 |
| I04 | RepositorioAnalitico | BaseDatosAnalitica | PostgreSQL con TLS 1.3 | 5432 |
| I05 | MotorRecomendacion | BaseDatosAnalitica | PostgreSQL con TLS 1.3 | 5432 |
| I06 | Carga de ProcesoSincronizacion | BaseDatosAnalitica | PostgreSQL con TLS 1.3 | 5432 |
| I07 | Extracción de ProcesoSincronizacion | ApiLojaGas en Odoo, solo lectura | HTTPS con TLS 1.3 | 443 |

Los puertos 8080, 8082, 8103 y 5432 solo admiten conexiones privadas desde los orígenes indicados. Las conexiones hacia Odoo y el geocodificador son salientes.

## Flujos principales

**Consulta de un mapa filtrado**

```mermaid
sequenceDiagram
    participant FE as Front-end
    participant PX as Proxy Nginx
    participant GW as APIGateway
    participant ST as ServicioTerritorial
    participant RA as RepositorioAnalitico
    participant DB as PostGIS
    FE->>PX: Pide un tile del mapa con filtros y token
    PX->>GW: Reenvía la petición por I01
    GW->>GW: Valida JWT, rol y zona, limita uso y registra auditoría
    GW->>ST: Entrega la petición con rol y zona
    ST->>ST: Valida filtros
    ST->>RA: Solicita los datos de la zona permitida
    RA->>DB: Consulta espacial con filtros y recorte por zona
    DB-->>RA: Tile vectorial
    RA-->>ST: Resultado
    ST-->>GW: Respuesta con caché
    GW-->>PX: Respuesta autorizada
    PX-->>FE: Tile para el visor
```

**Sincronización con Odoo**

```mermaid
sequenceDiagram
    participant TP as Tarea programada interna
    participant EX as Extracción
    participant OD as ApiLojaGas en Odoo
    participant VA as Validación
    participant CA as Carga
    participant DB as PostgreSQL
    TP->>EX: Inicia la sincronización cada hora
    EX->>OD: Lee solo los registros nuevos o modificados
    OD-->>EX: Registros incrementales
    EX->>VA: Entrega los registros
    VA->>VA: Aplica reglas de calidad y esquema y marca direcciones sin ubicar
    VA->>CA: Entrega los registros válidos
    CA->>DB: Guarda sin duplicar por id de Odoo y refresca resúmenes
```

**Ubicación de direcciones**

Después de cada sincronización, el Administrador crea un trabajo de geocodificación para las direcciones que la etapa de Validación marcó sin coordenadas.

```mermaid
sequenceDiagram
    participant GW as APIGateway
    participant SG as ServicioGeocodificacion
    participant RA as RepositorioAnalitico
    participant GE as SistemaGeocodificacion
    participant DB as PostgreSQL
    GW->>SG: Crea un trabajo de geocodificación y recibe 202 con jobId
    SG->>RA: Solicita las direcciones marcadas sin coordenadas
    RA->>DB: Consulta las direcciones pendientes
    DB-->>RA: Direcciones pendientes
    RA-->>SG: Direcciones pendientes
    SG->>GE: Envía máximo 1 petición por segundo y usa caché
    GE-->>SG: Coordenadas o sin resultado
    SG->>RA: Guarda las coordenadas y marca las direcciones sin ubicar
    RA->>DB: Actualiza las ubicaciones
```

El estado del trabajo y las direcciones que siguen sin ubicar se consultan en `/geocoding/jobs/{jobId}` y `/territorial/data-quality/unlocated`.

## API

Las rutas llevan el prefijo `/api/v1` y todas las consultas aceptan los filtros comunes `provincia`, `canton`, `zona`, `producto`, `distribuidor`, `periodo` y `tipoCliente`. Hay tres tipos de cuenta, según los actores de la Vista de Escenarios: Analista BI y Jefe de Distribución consultan la información comercial y territorial, y el Administrador del sistema gestiona la integración, la calidad de los datos y los usuarios. Las respuestas del Jefe de Distribución se limitan a su territorio asignado.

| Componente de ApiAnalitica | Base | Rutas principales |
|---|---|---|
| ServicioTerritorial | `/territorial` | `coverage`, `concentration/heatmap`, `concentration/hotspots`, `competitors`, `competitors/import`, `competition/comparison`, `competition/disputed-zones`, `boundaries/import`, `data-quality/unlocated` |
| ServicioTerritorial | `/geo` | `layers`, `tiles/{capa}/{z}/{x}/{y}.pbf`, `analysis/density`, `analysis/low-coverage`, `analysis/influence-areas`, `analysis/cross`, `features` |
| ServicioDistribuidores | `/distributors` | `/`, `{id}/sales` |
| ServicioRendimientoZonas | `/performance` | `sales`, `sales/ranking`, `customers`, `customers/consumption`, `indicators`, `indicators/compare`, `dashboard/executive` |
| ServicioRecomendaciones | `/recommendations` | `/`, `expansion/zones`, `expansion/priorities`, `positioning` |
| ServicioExportacion | `/export` | `reports` |
| ServicioGeocodificacion | `/geocoding` | `jobs`, `jobs/{jobId}` |
| APIGateway | `/access` | `profiles`, `profiles/{id}/scope`, `me` |

Las rutas `competitors/import`, `boundaries/import` y `/geocoding/jobs` modifican datos, por lo que el APIGateway solo las permite al rol Administrador. Las demás rutas son de consulta.

ProcesoSincronizacion no expone rutas a los usuarios. Su programación y la conexión con Odoo se configuran con variables de entorno.

ApiAnalitica genera su especificación OpenAPI con `@nestjs/swagger`, de modo que el front-end ve exactamente lo que ofrece el servidor.

## Estructura propuesta del repositorio

```text
lojagas-backend/
├── apps/
│   ├── api-analitica/
│   │   └── src/
│   │       ├── api-gateway/
│   │       ├── recomendaciones/
│   │       ├── distribuidores/
│   │       ├── rendimiento-zonas/
│   │       ├── territorial/
│   │       ├── exportacion/
│   │       ├── geocodificacion/
│   │       └── repositorio-analitico/
│   ├── motor-recomendacion/
│   └── proceso-sincronizacion/
│       └── src/
│           ├── extraccion/
│           ├── validacion/
│           └── carga/
├── libs/
│   ├── auth/        guards de rol y zona
│   ├── common/      filtros, paginación, errores y logs
│   ├── geo/         utilidades PostGIS y GeoJSON
│   ├── database/    conexión a la base de datos
│   └── contracts/   DTO compartidos
├── api-specs/       OpenAPI de ApiAnalitica
├── deploy/          Dockerfiles, docker-compose y nginx.conf
└── test/            pruebas e2e
```

Los esquemas, las migraciones y los índices espaciales de `BaseDatosAnalitica` los mantiene el rol de base de datos en `data/postgresql-spatial/`. El back-end solo consume esas estructuras.

## Despliegue

Cada microservicio se empaqueta en su propia imagen Docker y en el computador del equipo todo se levanta con `docker-compose`. Siguiendo el diagrama de despliegue, los tres contenedores se ejecutan en Docker Engine dentro del Application Server. PostgreSQL con PostGIS está en el mismo servidor, fuera de Docker Engine. El proxy Nginx y el front-end web se ubican en nodos separados. El sistema puede instalarse en servidores propios o en la nube con la misma estructura.

Odoo y el geocodificador quedan fuera como sistemas externos. Las claves se entregan como variables de entorno y cada microservicio expone una ruta `/health` para comprobar que funciona.

## Calidad y seguridad

| Atributo | Medida del back-end | Meta |
|---|---|---|
| Rendimiento | Mapas enviados por piezas, índices espaciales, resúmenes calculados con anticipación y memoria temporal | Menos de 2 segundos con 10 000 puntos y menos de medio segundo al cambiar filtros |
| Integridad y desacoplamiento | Actualización en segundo plano, lectura solo de datos nuevos y acceso de solo lectura a Odoo | Cero caídas de Odoo y actualización cada hora |
| Seguridad | Verificación del JWT y control por rol y zona en el APIGateway, validación de datos, límite de peticiones y registro de auditoría | Cada rol ve solo su territorio |
| Protección de datos | TLS 1.3 en todas las conexiones, acceso restringido a la base de datos y cifrado AES-256 del volumen persistente y los respaldos | Datos cifrados en tránsito y en reposo |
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
