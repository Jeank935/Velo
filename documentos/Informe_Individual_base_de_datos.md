# PLANTILLA DE INFORME INDIVIDUAL POR ROL
**Modelo 4+1 de Kruchten – Primer Bimestre**  
*Arquitectura de Software (DSOF_4069) | Proyecto Ascendere – Retos Empresariales*

---

## 1. Datos generales

| Campo | Detalle |
| :--- | :--- |
| **Nombre del estudiante:** | Andy Junior Veintimilla Quezada |
| **Paralelo:** | [Completar paralelo] |
| **Nombre del equipo / Proyecto:** | Equipo Velo – Sistema de Analítica Geográfica Comercial y Operativa (Loja Gas) |
| **Rol desempeñado:** | Base de Datos (Arquitectura e Ingeniería de Datos Espaciales) |
| **Fecha de entrega:** | 01 de diciembre de 2026 |

---

## 2. Descripción del rol

Durante el primer bimestre asumí el rol de **Responsable de Base de Datos** dentro del equipo multifuncional **Equipo Velo** para el reto empresarial de **Loja Gas**. Mi función principal consistió en diseñar la capa de persistencia analítica y geoespacial del sistema, asegurando el aislamiento absoluto del núcleo transaccional de **Odoo ERP** para evitar bloqueos o degradación de rendimiento durante la facturación diaria.

Entre las responsabilidades ejecutadas destacan:
* Definir la arquitectura del flujo de datos (*Data Lineage*) desde los orígenes transaccionales y geográficos hasta su consumo en mapas y tableros.
* Diseñar el modelo entidad-relación bajo un **Esquema en Estrella Híbrido** en **PostgreSQL + PostGIS (SRID 4326)**.
* Especificar el diccionario completo de datos con llaves de sincronización idempotentes.
* Articular la trazabilidad de los datos con las vistas Lógica, de Procesos, de Implementación, de Calidad y de Seguridad del Documento de Arquitectura de Software (SAD).

---

## 3. Contribución individual

**Orientaciones aplicadas del rol Base de Datos (Modelo 4+1 de Kruchten):**
* Organización de la capa de Datos y definición de artefactos de persistencia.
* Relación de los datos con los microservicios y el resto de la arquitectura.
* Documentación del linaje de datos (origen, transformaciones y uso a lo largo de las capas).
* Trazabilidad de los datos a través de las vistas del modelo.

### 3.1. Organización de la capa de Datos y definición de artefactos de persistencia

En correspondencia con la **Vista de Datos (Sección 10 del SAD)** y el directorio `data/` del monorepo (`postgresql-spatial/` y `analytical-stores/`), estructuré un Data Warehouse Espacial independiente sobre **PostgreSQL con la extensión PostGIS**. Descarté replicar las tablas normalizadas operativas de Odoo y diseñé un **Esquema en Estrella Híbrido** compuesto por 7 entidades:
* **Tabla central de hechos (`Fact_Ventas`):** Concentra las métricas acumulables (`monto_total` y `cantidad`) vinculadas a cinco llaves foráneas de contexto.
* **Seis tablas de dimensiones (`Dim_*`):** `Dim_ZonaTerritorial`, `Dim_Cliente`, `Dim_Distribuidor`, `Dim_Competidor`, `Dim_Producto` y `Dim_Tiempo`.

A nivel espacial, definí dos tipos geométricos nativos bajo el estándar geodésico mundial **WGS 84 (SRID 4326)**: geometrías puntuales (`ubicacion_punto`) para clientes, distribuidores y competidores, y geometrías de área (`geometria_poligono`) en `Dim_ZonaTerritorial`. Asimismo, establecí la creación de índices espaciales **GiST** sobre las columnas `GEOMETRY` para acelerar intersecciones topológicas y generación de teselas vectoriales, además de definir la verificación de granularidad de ventas por línea de producto para evitar duplicar importes.

### 3.2. Relación de los datos con los microservicios y el resto de la arquitectura

Articulé el almacenamiento analítico con los microservicios definidos en la **Vista de Implementación (Sección 8 del SAD)** bajo un principio de bajo acoplamiento y consumo de solo lectura:

* **Ingesta desacoplada (`loja-gas-api-consumer-service` y `geocoding-maps-service`):** El acceso a Odoo ERP se realiza de forma asíncrona e incremental (por lotes o *micro-batches* mediante JSON-RPC con cuenta técnica de solo lectura), sin conexiones directas desde los clientes hacia el ERP. Para garantizar cargas idempotentes sin duplicidad, incorporé una doble llave en las entidades sincronizadas: una clave primaria subrogada interna (`PK`) y el identificador original del ERP (`id_odoo_cliente`, `id_odoo_distribuidor`, `id_odoo_producto`, `id_odoo_venta`) con restricción `UNIQUE, NOT NULL`.
* **Procesamiento espacial (`spatial-analytics-gis-service`):** El Motor GIS consulta las geometrías de PostGIS para calcular densidad territorial, áreas de influencia e intersecciones competitivas, empaquetando las capas en **Vectores MVT (Mapbox Vector Tiles)** hacia los clientes web (`web-gateway`) y móvil (`smartphone-app` en React Native).
* **Analítica comercial y soporte a decisiones (`commercial-info-service`, `territorial-intelligence-service` y `decision-support-service`):** Estos servicios consumen las dimensiones pre-clasificadas (como `estado_atencion` en clientes o jerarquías en `Dim_Tiempo`) para servir métricas agregadas en JSON ligero y alimentar el futuro `ai-recommendation-engine`.

### 3.3. Documentación del linaje de datos (origen, transformaciones y uso)

Elaboré el **Grafo de Dependencias – Linaje de Datos Arquitectónico (Figura 10.1 del SAD)** y el **Informe General de Linaje de Datos**, documentando el ciclo de vida de la información en cinco fases secuenciales:

1. **Fase 1 (Orígenes de Datos):** Distinción entre tres fuentes: *Odoo ERP (Core)* como fuente única de verdad comercial, *Datos Externos (Competidores)* vía archivos o interfaces autorizadas, y *Servicios Geo (OSM/Mapbox)*, cuyo flujo de mapas base (*Tiles*) se enruta directamente hacia el Motor GIS en la Fase 4 para no almacenar imágenes cartográficas pesadas en PostGIS.
2. **Fase 2 (Ingesta y Calidad):** Extracción mediante un *Worker Asíncrono* seguida de un proceso de *Estandarización, Limpieza y Deduplicación* que valida coordenadas, gestiona valores nulos e integridad referencial antes de emitir una *Carga Limpia*.
3. **Fase 3 (Almacenamiento y Persistencia):** Consolidación en la *BD Analítica (PostGIS)* organizada en tres dominios lógicos (*Zonas / Comp*, *Clientes / Dist* y *Ventas / Prod*) que abastecen en paralelo a los motores de procesamiento.
4. **Fase 4 (Capa de Procesamiento) y Fase 5 (Boundary / Visualización):** Transformación paralela mediante el *Motor KPI* (que entrega JSON al *Tablero Analítico*) y el *Motor GIS* (que entrega *Vectores MVT* al *Visor Cartográfico*).

### 3.4. Trazabilidad de los datos a través de las vistas del modelo 4+1

Garanticé la coherencia de los artefactos de datos a lo largo de todas las vistas arquitectónicas del proyecto:

* **+1 Escenarios (Vista de Casos de Uso) y Vista de Procesos:** Alineé las entidades persistentes con los 18 casos de uso (especialmente el *Módulo 4: Integración y Calidad de Datos*, CU-4.1 a CU-4.3) y con la capa `«Entity»` de los diagramas de secuencia BCE (`Cliente`, `Distribuidor`, `Competidor`, `ZonaTerritorial`, `Venta`, `RepositorioAnalitico` y `RegistroAuditoria`). Además, las cardinalidades opcionales (`1` a `0..*`) permiten visualizar clientes o zonas con cero ventas para detectar brechas de cobertura.
* **Vista Lógica:** Aseguré la correspondencia directa entre las clases de la Capa 4 de Entidades de Dominio del diagrama de clases (Sección 6.2 del SAD) y las tablas físicas del modelo entidad-relación, manteniendo a `Dim_Competidor` vinculada solo a `Dim_ZonaTerritorial` y aislada de `Fact_Ventas` por carecer de facturación propia.
* **Vistas de Calidad (ISO/IEC 25010) y Seguridad (ISO/IEC 27001/27002 y LOPDP):** Vinculé los índices GiST y teselas MVT con la meta de renderizado de 10,000 puntos en menos de 2 segundos y filtrado menor a 500 ms. Asimismo, estructuré `Dim_ZonaTerritorial` como eje para aplicar filtrado territorial por rol (RBAC) y minimización de datos personales conforme a la LOPDP de Ecuador.

---

## 4. Evidencias de la contribución

* **Documento de Arquitectura de Software (SAD):** Redacción técnica y estructuración integral de la **Sección 10 (Vista de Datos)** del documento `SAD_Sistema_Analitica_Geografica` (v0.1, Equipo Velo), incluyendo Visión General, Linaje de Datos, Modelo de Datos y Diccionarios de Datos.
* **Informe General de Linaje de Datos (Data Lineage):** Documentación detallada del pipeline de 5 fases, aislamiento de Odoo ERP, procesamiento por *micro-batches* y entrega en MVT/JSON.
* **Diagrama de Linaje de Datos Arquitectónico (Figura 10.1 del SAD):** Modelado del grafo de dependencias en 5 fases que evidencia el aislamiento de Odoo ERP y la ruta de datos hacia MVT y JSON.
* **Diagrama Entidad-Relación Lojagas Analítica Geoespacial (Figura 10.2 del SAD):** Diseño del Esquema en Estrella Híbrido con llaves primarias, foráneas, cardinalidades y tipos espaciales `GEOMETRY`.
* **Diccionario de Datos Relacional y Espacial (Sección 10.3 del SAD):** Especificación formal de las 7 tablas (`Dim_ZonaTerritorial`, `Dim_Cliente`, `Dim_Distribuidor`, `Dim_Competidor`, `Dim_Producto`, `Dim_Tiempo` y `Fact_Ventas`), detallando tipos de datos, restricciones (`PK`, `FK`, `UNIQUE`, `NOT NULL`), estándar `SRID: 4326` y cardinalidades.
* **Documentación Wiki de Procesos (Diagramas de Secuencia BCE):** Documentación técnica en la Wiki del repositorio sobre la interacción entre controladores y entidades de datos en los módulos del sistema.

---

## 5. Relación con el Documento de Arquitectura de Software (DAS)

| Sección del DAS (SAD) | Aporte e integración de la contribución individual |
| :--- | :--- |
| **3. Objetivos y Restricciones Arquitectónicas** | Definición del aislamiento de Odoo ERP mediante sincronización independiente de solo lectura y almacenamiento analítico separado. |
| **4. Vista de Casos de Uso (Módulo 4)** | Alineación del diseño de datos con los casos de uso de Integración con Odoo (CU-4.1), Gestión de Datos Geográficos (CU-4.2) y Calidad de Datos (CU-4.3). |
| **6. Vista Lógica (Capa 4: Entidades)** | Correspondencia estructural entre las entidades de dominio del diagrama de clases y las tablas dimensionales y de hechos del modelo físico. |
| **7. Vista de Procesos (Secuencias BCE)** | Trazabilidad de consultas, validaciones de coordenadas, auditoría y persistencia entre los servicios de control y las entidades de datos. |
| **8. Vista de Implementación (Capa 5)** | Organización de los artefactos de persistencia en `data/postgresql-spatial/` y `data/analytical-stores/`, y contratos de consumo con microservicios. |
| **10. Vista de Datos (10.1, 10.2 y 10.3)** | Contribución principal: documentación completa del linaje en 5 fases, modelo entidad-relación en PostGIS y diccionario detallado de las 7 tablas. |
| **11. Calidad y 12. Seguridad** | Soporte de rendimiento mediante índices espaciales GiST y vectores MVT (ISO/IEC 25010), además de trazabilidad, RBAC territorial y minimización LOPDP. |

---

## 6. Reflexión breve

Desarrollar el rol de Base de Datos dentro del reto empresarial de Loja Gas permitió comprender que el diseño de datos en sistemas analíticos y geoespaciales exige equilibrar el rendimiento de consulta con la protección de los sistemas operativos existentes. El principal aprendizaje consistió en traducir un flujo lógico de ingesta y limpieza en un esquema dimensional híbrido sobre PostgreSQL y PostGIS capaz de responder simultáneamente a cálculos topológicos complejos y a tableros gerenciales.

Asimismo, trabajar de forma coordinada con Arquitectura, Backend, Frontend, UX/UI y Seguridad evidenció cómo las decisiones de datos —como las llaves de sincronización con Odoo, la indexación GiST y la segmentación por zona territorial— habilitan directamente la velocidad visual de los mapas, la experiencia del usuario y el cumplimiento normativo de protección de datos personales.

---

## 7. Anexos

### Anexo 1. Resumen Estructural del Esquema Dimensional Espacial (Sección 10.2 y 10.3 del DAS)

| Entidad / Tabla | Tipo de Tabla | Llaves e Identificadores | Atributos Espaciales y Métricas Clave |
| :--- | :--- | :--- | :--- |
| `Fact_Ventas` | Hechos (Central) | `id_venta` (PK), `id_odoo_venta` (UNIQUE), 5 FKs | `monto_total` (DECIMAL 12,2), `cantidad` (INT). |
| `Dim_ZonaTerritorial` | Dimensión Eje | `id_zona` (PK), `codigo_zona` (UNIQUE) | `geometria_poligono` (GEOMETRY SRID 4326), `tipo_zona`, `potencial_mercado`. |
| `Dim_Cliente` | Dimensión Actor | `id_cliente` (PK), `id_odoo_cliente` (UNIQUE), `id_zona` (FK) | `ubicacion_punto` (GEOMETRY Punto), `tipo_cliente`, `estado_atencion` (BOOLEAN). |
| `Dim_Distribuidor` | Dimensión Actor | `id_distribuidor` (PK), `id_odoo_distribuidor` (UNIQUE), `id_zona` (FK) | `ubicacion_punto` (GEOMETRY Punto), `capacidad_operativa` (INT). |
| `Dim_Competidor` | Dimensión Externa | `id_competidor` (PK), `id_zona` (FK) | `ubicacion_punto` (GEOMETRY Punto), `nombre_comercial`, `nivel_presencia`. |
| `Dim_Producto` | Dimensión Negocio | `id_producto` (PK), `id_odoo_producto` (UNIQUE) | `nombre_producto`, `categoria`. |
| `Dim_Tiempo` | Dimensión Temporal | `id_tiempo` (PK) | `fecha_completa` (DATE), `anio`, `mes`, `trimestre`. |

---

> **Notas de entrega:** Informe individual elaborado conforme a la plantilla oficial de la asignatura Arquitectura de Software (DSOF_4069). Recuerde completar el campo *Paralelo* en la tabla de Datos Generales antes de subir el archivo al repositorio.