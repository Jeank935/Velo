# LOJAGAS · Propuesta técnica de arquitectura y modelo de datos v8

**Entregable 1 · Diseño para revisión de arquitectura y BI · 17 de diciembre de 2026**

La API permite describir la red de bodegas, sus cupos, la flota adscrita y la cartera **tal como se observaron en un corte**. Se propone mantener cada observación con su ambiente, titular e instante de origen, y consultar por separado las cabeceras de distribuidor y sus desgloses. Así, una jefatura puede responder cuántas bodegas activas están bloqueadas o qué proporción de asignaciones tiene conductor, con un denominador verificable. Las ventas, la demanda y la posición de camiones requieren otras fuentes.

**Convención de procedencia.** **[JSON]** identifica un valor o una estructura observada. **[v6.1]** y **[v7]** identifican elementos de los diagramas. **[Propuesto]** identifica objetos v8, identificadores internos, controles y ampliaciones. **[Derivado]** identifica datos calculados o heredados de un contexto padre. Todos los nombres físicos, tipos SQL y reglas de publicación de v8 son **[Propuesto]**, incluso cuando la columna conserva literalmente un valor **[JSON]**.

### Base verificable

| Insumo examinado | Uso en el análisis | SHA-256 del archivo |
| --- | --- | --- |
| `LOJAGAS_v6.1_Modelo_Logico_Datos.svg` | Entidades de muestra, cartografía, estado de sesión y resultados calculados. | `c00a01b031794dfe7d1df3bdf024e671f4f1c17658c639e26a7c319105e0b60e` |
| `LOJAGAS_Modelo_Datos v7.svg` | Once entidades lógicas, cardinalidades, tipos y claves sugeridas. | `f6b050d663198c660aeca167a5217247ebf411538aa5486a49e73048e95b06a0` |
| `lojagas_crudo_20261214_1810.json` | Perfil sobre el archivo completo, incluidos los dos ambientes y las ramas de error. | `3b9efbd6be2468f9140b59e3f8e15bba1e5c0ef5075ef3d8d0aace2aec301882` |

## 1. Diagnóstico comparativo

| Dominio | v6.1 · capacidad representada | v7 · fortaleza o pérdida | Contraste con el JSON y decisión v8 |
| --- | --- | --- | --- |
| Identidad y grano | `PUNTO_COMERCIAL` concentra once campos por punto. De 240 puntos sintéticos, 168 representan clientes, 48 distribuidores y 24 competidores. | `CLIENTE_DISTRIBUIDOR` y `BODEGA` distinguen dos granos reales. Desaparecen las capas de clientes finales y competidores. | La API enumera distribuidores. Los cuatro campos `idDistribuidor` de bodega, vehículo, cupo y cuenta coinciden con el **RUC** padre en sus 134, 208, 100 y 104 apariciones. `cliente.idCliente` es otra clave. Resolver titular en la ingesta, guardar ambos identificadores con su significado y condicionar las otras capas a su fuente. |
| Extracción y errores | `sync`, `syncRun` y la revisión operan en la sesión de demostración. | El ER v7 empieza en el distribuidor y deja fuera listado, reintentos y respuestas fallidas. | Un ambiente entrega `primera_pagina.error` y cero detalles. En el otro hay 106 filas, 105 RUC distintos, 104 respuestas 200 y dos 409 del mismo RUC, con dos razones sociales y `codigoRequerido=true`. Conservar cada aparición y auditar ambos ambientes. |
| Territorio | `PROVINCIA_GEO` identifica dos polígonos. `LOCALIDAD_DEMO` y `PUNTO_COMERCIAL` permiten filtrar por nombre de localidad y trazar puntos. | `BODEGA` dispone de coordenadas. El ER carece de provincia, cantón y geometría territorial versionada. | En 134 bodegas hay 114 pares informados, tres fuera de rango y 20 ausentes. Quedan **111 pares en rango**. Recuperar la estructura de provincia y clasificar con polígonos validados. El SVG documenta la referencia a los polígonos y carece de sus vértices cartográficos de origen. |
| Tiempo | `PERIODO_MUESTRA.period` expresa antigüedad de 30, 90 o 365 días. Las dos series de ocho valores se generan por fórmula. | Los cupos se identifican por período. La cuenta usa una clave de estado actual y el esquema carece de una dimensión de corte transversal. | Hay un mes (`2026-12`), un instante del listado (`2026-12-14T23:07:41Z`) y 104 instantes de detalle, desde 23:07:42Z hasta 23:10:37Z. Almacenar los tres conceptos para reconstruir cada consulta. |
| Producto y cupos | `PRODUCTO_DEMO` asigna una categoría de GLP a cada punto. `amount` es un importe ilustrativo. | `PRODUCTO` y `CUPO_BODEGA_PRODUCTO` permiten varias líneas por bodega. `CUPO_DISTRIBUIDOR` conserva el resumen mensual. | Cuatro productos, 235 líneas y 100 cupos de cabecera. En cuatro detalles el objeto `cupo` es nulo. Discrepan dos cabeceras y tres líneas al comparar asignado − consumido con disponible. Preservar las tres medidas reportadas, calcular elegibilidad y consultar cada grano por separado. |
| Crédito y cobro | `ACTIVIDAD_COMERCIAL` agrupaba importes sintéticos por provincia o producto. | `ESTADO_CUENTA` y `ESTADO_CUENTA_BODEGA` habilitan saldos de cabecera y desglose. | 104 cuentas y 75 desgloses. Dos `porBodega[].idBodega` están ausentes del catálogo de las 134 bodegas. `fechaCorte` se encuentra en `datos`, un nivel por encima de `estadoCuenta`. Preservar las cabeceras, admitir 73 desgloses y derivar su instante del detalle. Falta moneda explícita. |
| Flota y conductores | La localización pertenecía al punto comercial de muestra. | v7 introduce maestros y dos puentes N:M. Ubica `propio` en `VEHICULO`. | 136 vehículos en 208 asignaciones y 228 conductores en 327 adscripciones. Hay 18 vehículos compartidos entre distribuidores y diez muestran distintos valores de `idConductor` entre sus asignaciones, incluido el nulo cuando aplica. `propio` llega en la fila anidada. Conservarlo allí mientras se confirma titularidad. Faltan GPS de vehículo, vínculo vehículo–bodega y rutas. |
| Estados y documentos | `updated` alimentaba la bandeja de revisión geográfica simulada. | Las fechas ARCH y las banderas de bodega permiten análisis operativo. Los atributos ARCH se repiten en dos tipos de titular. | Se observan 117 bodegas activas sin bloqueo, 11 activas con bloqueo y seis inactivas. Guardar ambos booleanos. Desanidar ARCH por nivel y preservar sus nulos. `documentacionVigente` y `cliente.tipo` son nulos en los 104 detalles. |
| Decisión y acceso | `PRIORIDAD_TERRITORIAL` combina brecha y demanda simuladas. `PERFIL_DEMO`, `ACCESO_VISTA`, filtros y preferencias organizan la interfaz. | El modelo v7 ofrece hechos operativos. Pierde la base de demostración para el ranking y las series comerciales. | Recuperar filtros territoriales, revisión de excepciones y alcance de consulta como requisitos. Demanda, ventas, competencia y cuentas de usuario necesitan fuentes independientes. Un rol de la demo tampoco acredita permisos en producción. |

## 2. Modelo de datos v8

### Arquitectura y grano de observación [Propuesto]

1. **Captura restringida (`ing`).** Se conserva el archivo de bytes en almacenamiento inmutable con acceso restringido, su SHA-256 y una copia lógica JSONB por ambiente. Listado y respuestas tienen posiciones independientes. Cada reintento produce una ejecución y un resultado rastreable.
2. **Núcleo operativo en 3FN (`op` y `ref`).** Los identificadores estables se separan de los atributos observados en cada corte. Los estados de catálogo se referencian por clave. Las asignaciones representan relaciones N:M. El período y la hora del detalle pertenecen a la observación del distribuidor y se heredan al consultar sus hijos.
3. **Consulta analítica (`bi`).** Siete vistas sobre hechos de instantánea y dimensiones conformadas permiten filtrar producto, período, distribuidor y territorio. Una tabla derivada conserva la clasificación espacial. La consulta elige ambiente y corte antes de agregar. La publicación a una jefatura usa vistas autorizadas y expone la cobertura de ese corte.

**Elección de claves.** `fuente` es un alias configurado. `corte` es un consecutivo interno por fuente. Los identificadores API se conservan como texto opaco con sus ceros iniciales. El RUC, la placa, el documento de conductor, el nombre y el código ARCH sirven para cotejo controlado. La clave de bodega incluye titular hasta confirmar si `idBodega` es global y qué ocurre en un traspaso. Si Loja Gas acredita continuidad de una bodega al cambiar de titular, se incorporará **[Propuesto]** una identidad permanente con historial de adscripción.

**Dependencias que gobiernan la 3FN.** En `op.producto_corte`, (fuente, corte, producto) determina código y nombre. En `op.asig_vehiculo`, (fuente, corte, distribuidor, vehículo) determina conductor opcional y `propio`. El cupo de producto depende de (fuente, corte, distribuidor, bodega, producto). Los nombres de conductor y de bodega repetidos en otros bloques se cotejan con el maestro de su corte. Los importes y saldos **reportados** se guardan como observaciones independientes de la fuente para poder identificar diferencias. Las conciliaciones, tasas y clasificaciones espaciales viven en BI o en el registro de calidad.

### Diccionario físico y entidad–relación

La siguiente guía fija la unidad de cada tabla. El DDL íntegro del apartado 2.2 especifica **todos los campos, tipos, PK, FK, restricciones de unicidad, nulos e índices**. La clave `ref.clave` es texto no vacío sin espacios exteriores. Cada `PK` exige valores presentes. El inventario independiente desarrolla el mapeo hasta la ruta JSON.

### 2.1. Granos y claves primarias [Propuesto]

| Tabla | Unidad de registro | PK en orden |
| --- | --- | --- |
| `ing.fuente` | Un ambiente lógico. El alias interno permite aislar claves y registros de error. | `fuente` |
| `ing.lote` | Una interpretación de un extracto de ambiente. La misma fecha puede tener revisiones. | `fuente, corte` |
| `ing.ejecucion` | Un intento de carga o repetición. Puede fallar antes de asignar corte. | `ejecucion_id` |
| `ing.listado` | Una posición del arreglo de la primera página. Conserva repeticiones. | `fuente, corte, idx` |
| `ing.respuesta` | Una respuesta del arreglo de distribuidores, incluidas las fallidas. | `fuente, corte, idx` |
| `ing.hallazgo` | Una regla infringida en una ruta concreta de un corte. | `fuente, corte, ruta, regla` |
| `ing.revision` | Una decisión humana sobre un hallazgo. Las revisiones se añaden en secuencia. | `fuente, corte, ruta, regla, numero` |
| `ref.estado_cartera` | Un valor aprobado del catálogo de estado que informa el cliente. | `codigo` |
| `ref.tipo_bodega` | Un valor aprobado del catálogo de modalidad del distribuidor en la bodega. | `codigo` |
| `ref.tipo_cupo` | Un valor aprobado del catálogo de modalidad de la asignación de producto. | `codigo` |
| `ref.cartografia` | Una edición de límites con procedencia y sistema de referencia. | `version_geo` |
| `ref.provincia` | Un polígono o multipolígono identificado en una versión cartográfica. | `version_geo, iso` |
| `op.distribuidor` | Identidad comercial del distribuidor en un ambiente. | `fuente, id_cliente` |
| `op.bodega` | Identidad de bodega dentro del distribuidor en un ambiente. | `fuente, id_cliente, id_bodega` |
| `op.producto` | Identidad de producto en un ambiente. | `fuente, id_producto` |
| `op.vehiculo` | Identidad de vehículo compartible en un ambiente. | `fuente, id_vehiculo` |
| `op.conductor` | Identidad de conductor compartible en un ambiente. | `fuente, id_conductor` |
| `op.distribuidor_corte` | Un detalle admitido por distribuidor y corte. Ancla el mes y la hora del detalle. | `fuente, corte, id_cliente` |
| `op.bodega_corte` | Estado y atributos de una bodega de su titular en un corte. | `fuente, corte, id_cliente, id_bodega` |
| `op.ubicacion_bodega` | Resultado de leer el par de coordenadas de una bodega. Siempre se genera una fila para la bodega admitida. | `fuente, corte, id_cliente, id_bodega` |
| `op.arch_distribuidor` | Una documentación ARCH reportada para el distribuidor en el corte. | `fuente, corte, id_cliente` |
| `op.arch_bodega` | Una documentación ARCH reportada para la bodega en el corte. | `fuente, corte, id_cliente, id_bodega` |
| `op.producto_corte` | Descripción observada de un producto compartido en el corte. | `fuente, corte, id_producto` |
| `op.vehiculo_corte` | Atributos comunes de un vehículo en el corte. | `fuente, corte, id_vehiculo` |
| `op.conductor_corte` | Atributos privados comunes de un conductor en el corte. | `fuente, corte, id_conductor` |
| `op.asig_conductor` | Una adscripción de un conductor a un distribuidor en un corte. | `fuente, corte, id_cliente, id_conductor` |
| `op.asig_vehiculo` | Una adscripción de un vehículo a un distribuidor en un corte. | `fuente, corte, id_cliente, id_vehiculo` |
| `op.cupo_distribuidor` | Un cupo de cabecera observado para el cliente, en el mes de su detalle. | `fuente, corte, id_cliente` |
| `op.cupo_producto` | Un cupo reportado para una combinación de bodega y producto en el corte. | `fuente, corte, id_cliente, id_bodega, id_producto` |
| `op.cuenta` | Un estado de cuenta reportado por distribuidor y corte. | `fuente, corte, id_cliente` |
| `op.cuenta_bodega` | Un desglose financiero de una cuenta para una bodega del mismo titular y corte. | `fuente, corte, id_cliente, id_bodega` |
| `bi.geo_bodega` | Una clasificación espacial reproducible de un par válido. Se fija una versión de límites por ejecución aprobada. | `fuente, corte, id_cliente, id_bodega` |

### Código del diagrama entidad–relación

El ER se presenta en tres bloques Mermaid que comparten los mismos nombres de entidad. Cada bloque se puede copiar y visualizar por separado. Se muestran las claves y algunos atributos de las entidades centrales. Las líneas describen relaciones entre filas admitidas. El contrato de carga exige una evaluación de ubicación por bodega, aunque su ausencia transitoria es admisible durante la carga. El DDL conserva la composición exacta de cada FK.

**Captura, conciliación y seguimiento**

```mermaid
erDiagram
    FUENTE ||--o{ LOTE : origina
    FUENTE ||--o{ EJECUCION : registra
    LOTE o|--o{ EJECUCION : procesa
    LOTE ||--o{ LISTADO : enumera
    LOTE ||--o{ RESPUESTA : contiene
    RESPUESTA ||--o| DISTRIBUIDOR_CORTE : fundamenta
    LOTE ||--o{ HALLAZGO : presenta
    HALLAZGO ||--o{ REVISION : recibe
    LOTE {
        text fuente PK, FK
        bigint corte PK
        timestamptz fecha_listado
        text hash_contenido
        text version_reglas
    }
    RESPUESTA {
        text fuente PK, FK
        bigint corte PK, FK
        integer idx PK
        smallint estado_http
    }
    HALLAZGO {
        text fuente PK, FK
        bigint corte PK, FK
        text ruta PK
        text regla PK
    }
```

**Territorio, cupos y cuenta**

```mermaid
erDiagram
    FUENTE ||--o{ DISTRIBUIDOR : identifica
    DISTRIBUIDOR ||--o{ DISTRIBUIDOR_CORTE : observado
    ESTADO_CARTERA ||--o{ DISTRIBUIDOR_CORTE : clasifica
    DISTRIBUIDOR ||--o{ BODEGA : registra
    BODEGA ||--o{ BODEGA_CORTE : observada
    DISTRIBUIDOR_CORTE ||--o{ BODEGA_CORTE : declara
    TIPO_BODEGA ||--o{ BODEGA_CORTE : clasifica
    DISTRIBUIDOR_CORTE ||--o| ARCH_DISTRIBUIDOR : documenta
    BODEGA_CORTE ||--o| ARCH_BODEGA : documenta
    DISTRIBUIDOR_CORTE ||--o| CUPO_DISTRIBUIDOR : informa
    FUENTE ||--o{ PRODUCTO : identifica
    PRODUCTO ||--o{ PRODUCTO_CORTE : observado
    LOTE ||--o{ PRODUCTO_CORTE : contiene
    PRODUCTO_CORTE ||--o{ CUPO_PRODUCTO : identifica
    BODEGA_CORTE ||--o{ CUPO_PRODUCTO : declara
    TIPO_CUPO ||--o{ CUPO_PRODUCTO : clasifica
    DISTRIBUIDOR_CORTE ||--o| CUENTA : informa
    CUENTA ||--o{ CUENTA_BODEGA : desglosa
    BODEGA_CORTE ||--o| CUENTA_BODEGA : concilia
    DISTRIBUIDOR_CORTE {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        integer idx_respuesta FK
        date periodo
        timestamptz fecha_detalle
    }
    CUPO_PRODUCTO {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        text id_bodega PK, FK
        text id_producto PK, FK
        bigint asignado
        bigint consumido
        bigint disponible
    }
    CUENTA_BODEGA {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        text id_bodega PK, FK
        numeric saldo_adeudado
        integer facturas_abiertas
    }
```

**Flota compartida y clasificación territorial**

```mermaid
erDiagram
    FUENTE ||--o{ VEHICULO : identifica
    FUENTE ||--o{ CONDUCTOR : identifica
    LOTE ||--o{ VEHICULO_CORTE : contiene
    LOTE ||--o{ CONDUCTOR_CORTE : contiene
    VEHICULO ||--o{ VEHICULO_CORTE : observado
    CONDUCTOR ||--o{ CONDUCTOR_CORTE : observado
    DISTRIBUIDOR_CORTE ||--o{ ASIG_VEHICULO : utiliza
    DISTRIBUIDOR_CORTE ||--o{ ASIG_CONDUCTOR : asocia
    CONDUCTOR_CORTE ||--o{ ASIG_CONDUCTOR : participa
    VEHICULO_CORTE ||--o{ ASIG_VEHICULO : participa
    ASIG_CONDUCTOR o|--o{ ASIG_VEHICULO : conduce
    BODEGA_CORTE ||--o| UBICACION_BODEGA : evalua
    UBICACION_BODEGA ||--o| GEO_BODEGA : clasificada
    CARTOGRAFIA ||--o{ PROVINCIA : contiene
    CARTOGRAFIA ||--o{ GEO_BODEGA : sustenta
    PROVINCIA o|--o{ GEO_BODEGA : asigna
    ASIG_VEHICULO {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        text id_vehiculo PK, FK
        text id_conductor FK "opcional"
        boolean propio
    }
    ASIG_CONDUCTOR {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        text id_conductor PK, FK
    }
    GEO_BODEGA {
        text fuente PK, FK
        bigint corte PK, FK
        text id_cliente PK, FK
        text id_bodega PK, FK
        text version_geo FK
        text provincia FK
        text estado_cruce
    }
```

### 2.2. Contrato físico para PostgreSQL [Propuesto]

El primer bloque crea los esquemas y las 32 tablas en una base vacía. El segundo crea las siete vistas de consulta. Las FK usan el comportamiento de restricción por defecto. En las FK compuestas opcionales, las columnas de contexto son obligatorias y solo el identificador opcional puede quedar nulo.

<details>
<summary>Ver DDL completo de tablas, restricciones, índices y catálogos</summary>

```sql
CREATE SCHEMA ing;
CREATE SCHEMA ref;
CREATE SCHEMA op;
CREATE SCHEMA bi;

CREATE DOMAIN ref.clave AS text
  CHECK (VALUE = btrim(VALUE) AND VALUE <> '');

CREATE TABLE ing.fuente (
  fuente ref.clave NOT NULL,
  descripcion text NOT NULL,
  PRIMARY KEY (fuente)
);

CREATE TABLE ing.lote (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  fecha_listado timestamptz,
  total integer,
  limite integer,
  desde integer,
  error_pagina text,
  objeto_raw ref.clave NOT NULL,
  hash_archivo text NOT NULL,
  hash_contenido text NOT NULL,
  version_reglas ref.clave NOT NULL,
  crudo jsonb NOT NULL,
  recibido_en timestamptz NOT NULL DEFAULT now(),
  estado ref.clave NOT NULL,
  PRIMARY KEY (fuente, corte),
  UNIQUE (fuente, hash_contenido, version_reglas),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente),
  CHECK (corte > 0),
  CHECK (total >= 0 AND limite > 0 AND desde >= 0),
  CHECK (hash_archivo ~ '^[0-9a-f]{64}$' AND hash_contenido ~ '^[0-9a-f]{64}$'),
  CHECK (jsonb_typeof(crudo) = 'object'),
  CHECK (estado IN ('recibido','fallido','parcial','aprobado','sustituido')),
  CHECK (estado NOT IN ('aprobado','parcial') OR (fecha_listado IS NOT NULL AND total IS NOT NULL AND limite IS NOT NULL AND desde IS NOT NULL AND error_pagina IS NULL))
);

CREATE TABLE ing.ejecucion (
  ejecucion_id bigint GENERATED ALWAYS AS IDENTITY,
  fuente ref.clave NOT NULL,
  corte bigint,
  inicio timestamptz NOT NULL DEFAULT now(),
  fin timestamptz,
  resultado ref.clave NOT NULL,
  PRIMARY KEY (ejecucion_id),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  CHECK (resultado IN ('en_curso','cargado','repetido','fallido')),
  CHECK (fin IS NULL OR fin >= inicio),
  CHECK ((resultado='en_curso') = (fin IS NULL))
);

CREATE TABLE ing.listado (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  idx integer NOT NULL,
  ruc text,
  razon_social text,
  PRIMARY KEY (fuente, corte, idx),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  CHECK (idx >= 0)
);

CREATE TABLE ing.respuesta (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  idx integer NOT NULL,
  ruc text,
  razon_social text,
  codigo text,
  estado_http smallint,
  error_detalle text,
  codigo_requerido boolean,
  PRIMARY KEY (fuente, corte, idx),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  CHECK (idx >= 0),
  CHECK (estado_http BETWEEN 100 AND 599)
);

CREATE TABLE ing.hallazgo (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  ruta text NOT NULL,
  regla ref.clave NOT NULL,
  severidad ref.clave NOT NULL,
  detectado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (fuente, corte, ruta, regla),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  CHECK (severidad IN ('aviso','bloquea_fila','bloquea_corte'))
);

CREATE TABLE ing.revision (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  ruta text NOT NULL,
  regla ref.clave NOT NULL,
  numero integer NOT NULL,
  estado ref.clave NOT NULL,
  autor_ref ref.clave NOT NULL,
  registrado_en timestamptz NOT NULL DEFAULT now(),
  nota text,
  PRIMARY KEY (fuente, corte, ruta, regla, numero),
  FOREIGN KEY (fuente, corte, ruta, regla) REFERENCES ing.hallazgo (fuente, corte, ruta, regla),
  CHECK (numero > 0),
  CHECK (estado IN ('en_revision','aceptado','corregido','reabierto'))
);

CREATE TABLE ref.estado_cartera (
  codigo ref.clave NOT NULL,
  etiqueta text NOT NULL,
  PRIMARY KEY (codigo)
);

CREATE TABLE ref.tipo_bodega (
  codigo ref.clave NOT NULL,
  etiqueta text NOT NULL,
  PRIMARY KEY (codigo)
);

CREATE TABLE ref.tipo_cupo (
  codigo ref.clave NOT NULL,
  etiqueta text NOT NULL,
  PRIMARY KEY (codigo)
);

CREATE TABLE ref.cartografia (
  version_geo ref.clave NOT NULL,
  procedencia text NOT NULL,
  srid integer NOT NULL,
  PRIMARY KEY (version_geo),
  CHECK (srid = 4326)
);

CREATE TABLE ref.provincia (
  version_geo ref.clave NOT NULL,
  iso ref.clave NOT NULL,
  nombre text NOT NULL,
  shape_id text,
  grupo text,
  tipo text,
  geometria jsonb NOT NULL,
  PRIMARY KEY (version_geo, iso),
  FOREIGN KEY (version_geo) REFERENCES ref.cartografia (version_geo),
  CHECK (jsonb_typeof(geometria) = 'object' AND geometria ? 'type' AND geometria ? 'coordinates' AND jsonb_typeof(geometria->'type') = 'string' AND jsonb_typeof(geometria->'coordinates') = 'array' AND geometria->>'type' IN ('Polygon','MultiPolygon'))
);

CREATE TABLE op.distribuidor (
  fuente ref.clave NOT NULL,
  id_cliente ref.clave NOT NULL,
  PRIMARY KEY (fuente, id_cliente),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente)
);

CREATE TABLE op.bodega (
  fuente ref.clave NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  PRIMARY KEY (fuente, id_cliente, id_bodega),
  FOREIGN KEY (fuente, id_cliente) REFERENCES op.distribuidor (fuente, id_cliente)
);

CREATE TABLE op.producto (
  fuente ref.clave NOT NULL,
  id_producto ref.clave NOT NULL,
  PRIMARY KEY (fuente, id_producto),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente)
);

CREATE TABLE op.vehiculo (
  fuente ref.clave NOT NULL,
  id_vehiculo ref.clave NOT NULL,
  PRIMARY KEY (fuente, id_vehiculo),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente)
);

CREATE TABLE op.conductor (
  fuente ref.clave NOT NULL,
  id_conductor ref.clave NOT NULL,
  PRIMARY KEY (fuente, id_conductor),
  FOREIGN KEY (fuente) REFERENCES ing.fuente (fuente)
);

CREATE TABLE op.distribuidor_corte (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  idx_respuesta integer NOT NULL,
  ruc text NOT NULL,
  razon_social text NOT NULL,
  estado_cartera ref.clave NOT NULL,
  motivo_bloqueo text,
  periodo date NOT NULL,
  fecha_detalle timestamptz NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente),
  UNIQUE (fuente, corte, idx_respuesta),
  FOREIGN KEY (fuente, id_cliente) REFERENCES op.distribuidor (fuente, id_cliente),
  FOREIGN KEY (fuente, corte, idx_respuesta) REFERENCES ing.respuesta (fuente, corte, idx),
  FOREIGN KEY (estado_cartera) REFERENCES ref.estado_cartera (codigo),
  CHECK (ruc ~ '^[0-9]{13}$'),
  CHECK (btrim(razon_social) <> ''),
  CHECK (extract(day FROM periodo) = 1)
);

CREATE TABLE op.bodega_corte (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  codigo ref.clave NOT NULL,
  nombre text NOT NULL,
  direccion text,
  tipo_bodega ref.clave NOT NULL,
  activa boolean NOT NULL,
  bloqueada boolean NOT NULL,
  motivo_bloqueo text,
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, id_cliente, id_bodega) REFERENCES op.bodega (fuente, id_cliente, id_bodega),
  FOREIGN KEY (tipo_bodega) REFERENCES ref.tipo_bodega (codigo)
);

CREATE TABLE op.ubicacion_bodega (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  estado_par ref.clave NOT NULL,
  latitud numeric(9,6),
  longitud numeric(9,6),
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_cliente, id_bodega) REFERENCES op.bodega_corte (fuente, corte, id_cliente, id_bodega),
  CHECK (estado_par IN ('ausente','invalido','valido')),
  CHECK ((estado_par='valido' AND latitud IS NOT NULL AND longitud IS NOT NULL) OR (estado_par<>'valido' AND latitud IS NULL AND longitud IS NULL)),
  CHECK (latitud BETWEEN -90 AND 90 AND longitud BETWEEN -180 AND 180)
);

CREATE TABLE op.arch_distribuidor (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  codigo text,
  fecha_autorizacion date,
  fecha_extincion date,
  advertencia text,
  PRIMARY KEY (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente)
);

CREATE TABLE op.arch_bodega (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  codigo text,
  fecha_autorizacion date,
  fecha_extincion date,
  advertencia text,
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_cliente, id_bodega) REFERENCES op.bodega_corte (fuente, corte, id_cliente, id_bodega)
);

CREATE TABLE op.producto_corte (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_producto ref.clave NOT NULL,
  codigo ref.clave NOT NULL,
  nombre text NOT NULL,
  PRIMARY KEY (fuente, corte, id_producto),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  FOREIGN KEY (fuente, id_producto) REFERENCES op.producto (fuente, id_producto)
);

CREATE TABLE op.vehiculo_corte (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_vehiculo ref.clave NOT NULL,
  placa ref.clave NOT NULL,
  capacidad_aprobada numeric(18,4),
  PRIMARY KEY (fuente, corte, id_vehiculo),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  FOREIGN KEY (fuente, id_vehiculo) REFERENCES op.vehiculo (fuente, id_vehiculo),
  CHECK (capacidad_aprobada >= 0)
);

CREATE TABLE op.conductor_corte (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_conductor ref.clave NOT NULL,
  nombre text NOT NULL,
  cedula text,
  PRIMARY KEY (fuente, corte, id_conductor),
  FOREIGN KEY (fuente, corte) REFERENCES ing.lote (fuente, corte),
  FOREIGN KEY (fuente, id_conductor) REFERENCES op.conductor (fuente, id_conductor),
  CHECK (cedula IS NULL OR btrim(cedula) <> '')
);

CREATE TABLE op.asig_conductor (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_conductor ref.clave NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente, id_conductor),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_conductor) REFERENCES op.conductor_corte (fuente, corte, id_conductor)
);

CREATE TABLE op.asig_vehiculo (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_vehiculo ref.clave NOT NULL,
  id_conductor ref.clave,
  propio boolean NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente, id_vehiculo),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_vehiculo) REFERENCES op.vehiculo_corte (fuente, corte, id_vehiculo),
  FOREIGN KEY (fuente, corte, id_cliente, id_conductor) REFERENCES op.asig_conductor (fuente, corte, id_cliente, id_conductor)
);

CREATE TABLE op.cupo_distribuidor (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_cupo ref.clave NOT NULL,
  asignado bigint NOT NULL,
  consumido bigint NOT NULL,
  disponible bigint NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente)
);

CREATE TABLE op.cupo_producto (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  id_producto ref.clave NOT NULL,
  tipo_cupo ref.clave NOT NULL,
  asignado bigint NOT NULL,
  consumido bigint NOT NULL,
  disponible bigint NOT NULL,
  inicial bigint NOT NULL,
  ajuste bigint NOT NULL,
  limita boolean NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega, id_producto),
  FOREIGN KEY (fuente, corte, id_cliente, id_bodega) REFERENCES op.bodega_corte (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_producto) REFERENCES op.producto_corte (fuente, corte, id_producto),
  FOREIGN KEY (tipo_cupo) REFERENCES ref.tipo_cupo (codigo)
);

CREATE TABLE op.cuenta (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_estado_cuenta ref.clave NOT NULL,
  saldo_adeudado numeric(18,2) NOT NULL,
  saldo_favor numeric(18,2) NOT NULL,
  anticipos numeric(18,2) NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.distribuidor_corte (fuente, corte, id_cliente)
);

CREATE TABLE op.cuenta_bodega (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  saldo_adeudado numeric(18,2) NOT NULL,
  facturas_abiertas integer NOT NULL,
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_cliente) REFERENCES op.cuenta (fuente, corte, id_cliente),
  FOREIGN KEY (fuente, corte, id_cliente, id_bodega) REFERENCES op.bodega_corte (fuente, corte, id_cliente, id_bodega),
  CHECK (facturas_abiertas >= 0)
);

CREATE TABLE bi.geo_bodega (
  fuente ref.clave NOT NULL,
  corte bigint NOT NULL,
  id_cliente ref.clave NOT NULL,
  id_bodega ref.clave NOT NULL,
  version_geo ref.clave NOT NULL,
  estado_cruce ref.clave NOT NULL,
  provincia ref.clave,
  PRIMARY KEY (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (fuente, corte, id_cliente, id_bodega) REFERENCES op.ubicacion_bodega (fuente, corte, id_cliente, id_bodega),
  FOREIGN KEY (version_geo) REFERENCES ref.cartografia (version_geo),
  FOREIGN KEY (version_geo, provincia) REFERENCES ref.provincia (version_geo, iso),
  CHECK (estado_cruce IN ('unica','fuera','ambigua')),
  CHECK ((estado_cruce='unica') = (provincia IS NOT NULL))
);

CREATE UNIQUE INDEX lote_publicado_fecha ON ing.lote (fuente, fecha_listado) WHERE estado IN ('aprobado','parcial');
CREATE INDEX lote_fecha ON ing.lote (fuente, fecha_listado DESC, corte DESC);
CREATE INDEX listado_ruc ON ing.listado (fuente, corte, ruc);
CREATE INDEX respuesta_ruc ON ing.respuesta (fuente, corte, ruc, estado_http);
CREATE INDEX distribuidor_mes ON op.distribuidor_corte (fuente, periodo, corte, id_cliente);
CREATE INDEX distribuidor_ruc ON op.distribuidor_corte (fuente, ruc, corte);
CREATE INDEX cupo_producto_id ON op.cupo_producto (fuente, corte, id_producto);
CREATE INDEX asig_vehiculo_recurso ON op.asig_vehiculo (fuente, corte, id_vehiculo);
CREATE INDEX asig_conductor_recurso ON op.asig_conductor (fuente, corte, id_conductor);
CREATE INDEX geo_provincia ON bi.geo_bodega (fuente, corte, version_geo, provincia);
CREATE INDEX hallazgo_regla ON ing.hallazgo (fuente, corte, regla, severidad);

CREATE FUNCTION op.validar_origen_detalle() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM ing.respuesta r
    WHERE (r.fuente, r.corte, r.idx) = (NEW.fuente, NEW.corte, NEW.idx_respuesta)
      AND r.estado_http = 200 AND r.ruc = NEW.ruc
  ) THEN
    RAISE EXCEPTION 'Detalle sin respuesta satisfactoria del mismo RUC'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER valida_detalle BEFORE INSERT OR UPDATE ON op.distribuidor_corte
FOR EACH ROW EXECUTE FUNCTION op.validar_origen_detalle();

CREATE FUNCTION bi.validar_par_geo() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM op.ubicacion_bodega u
    WHERE (u.fuente, u.corte, u.id_cliente, u.id_bodega) =
          (NEW.fuente, NEW.corte, NEW.id_cliente, NEW.id_bodega)
      AND u.estado_par = 'valido'
  ) THEN
    RAISE EXCEPTION 'Clasificación espacial sin par válido' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER valida_cruce BEFORE INSERT OR UPDATE ON bi.geo_bodega
FOR EACH ROW EXECUTE FUNCTION bi.validar_par_geo();

INSERT INTO ref.estado_cartera (codigo, etiqueta)
VALUES ('al_dia','Al Dia'), ('bloqueado','Bloqueado');
INSERT INTO ref.tipo_bodega (codigo, etiqueta) VALUES ('cupo','cupo'), ('meta','meta');
INSERT INTO ref.tipo_cupo (codigo, etiqueta) VALUES ('cupo','cupo'), ('meta','meta');
```

</details>

<details>
<summary>Ver SQL de las siete vistas analíticas</summary>

```sql
CREATE VIEW bi.v_cortes AS
SELECT fuente, corte, fecha_listado, estado
FROM ing.lote
WHERE estado IN ('aprobado', 'parcial');

CREATE VIEW bi.v_calidad_detalle AS
SELECT l.fuente, l.corte,
       (SELECT count(*) FROM ing.listado x
        WHERE (x.fuente,x.corte)=(l.fuente,l.corte)) AS filas_listadas,
       (SELECT count(DISTINCT x.ruc) FROM ing.listado x
        WHERE (x.fuente,x.corte)=(l.fuente,l.corte)
          AND x.ruc ~ '^[0-9]{13}$') AS ruc_listados,
       (SELECT count(DISTINCT d.ruc) FROM op.distribuidor_corte d
        WHERE (d.fuente,d.corte)=(l.fuente,l.corte) AND EXISTS (
          SELECT 1 FROM ing.listado x
          WHERE (x.fuente,x.corte,x.ruc)=(d.fuente,d.corte,d.ruc)
        )) AS ruc_con_detalle,
       (SELECT count(*) FROM ing.respuesta r
        WHERE (r.fuente,r.corte)=(l.fuente,l.corte)
          AND r.estado_http=409) AS respuestas_409
FROM bi.v_cortes l;

CREATE VIEW bi.v_cupo_distribuidor AS
SELECT d.fuente, d.corte, d.id_cliente, d.periodo,
       q.asignado, q.consumido, q.disponible,
       CASE WHEN q.id_cupo IS NULL THEN 'sin_cupo'
            WHEN least(q.asignado,q.consumido,q.disponible) >= 0
             AND q.asignado::numeric-q.consumido=q.disponible THEN 'conciliado'
            ELSE 'por_revisar' END AS calidad
FROM op.distribuidor_corte d
JOIN bi.v_cortes l USING (fuente,corte)
LEFT JOIN op.cupo_distribuidor q USING (fuente,corte,id_cliente);

CREATE VIEW bi.v_cupo_producto AS
SELECT q.fuente, q.corte, q.id_cliente, q.id_bodega, q.id_producto,
       p.nombre AS producto, d.periodo, q.tipo_cupo, q.asignado,
       q.consumido, q.disponible, q.inicial, q.ajuste, q.limita,
       (least(q.asignado,q.consumido,q.disponible) >= 0
        AND q.asignado::numeric-q.consumido=q.disponible) AS conciliado
FROM op.cupo_producto q
JOIN bi.v_cortes l USING (fuente,corte)
JOIN op.distribuidor_corte d USING (fuente,corte,id_cliente)
JOIN op.producto_corte p USING (fuente,corte,id_producto);

CREATE VIEW bi.v_red_provincial AS
WITH red AS (
  SELECT b.fuente, b.corte, b.id_cliente, b.activa, b.bloqueada,
         g.version_geo, g.provincia,
         CASE WHEN u.estado_par IS NULL THEN 'sin_evaluar'
              WHEN u.estado_par <> 'valido' THEN u.estado_par
              ELSE coalesce(g.estado_cruce,'pendiente_cruce') END AS estado_ubicacion
  FROM op.bodega_corte b
  JOIN bi.v_cortes l USING (fuente,corte)
  LEFT JOIN op.ubicacion_bodega u USING (fuente,corte,id_cliente,id_bodega)
  LEFT JOIN bi.geo_bodega g USING (fuente,corte,id_cliente,id_bodega)
)
SELECT fuente, corte, version_geo, provincia, estado_ubicacion,
       count(*) AS bodegas, count(DISTINCT id_cliente) AS distribuidores,
       count(*) FILTER (WHERE activa AND NOT bloqueada) AS activas_sin_bloqueo,
       count(*) FILTER (WHERE activa AND bloqueada) AS activas_bloqueadas,
       count(*) FILTER (WHERE NOT activa) AS inactivas
FROM red
GROUP BY fuente,corte,version_geo,provincia,estado_ubicacion;

CREATE VIEW bi.v_flota AS
SELECT l.fuente, l.corte, count(a.id_vehiculo) AS asignaciones,
       count(DISTINCT a.id_vehiculo) AS vehiculos_distintos,
       count(a.id_conductor) AS asignaciones_con_conductor,
       count(a.id_vehiculo)-count(a.id_conductor) AS asignaciones_sin_conductor
FROM bi.v_cortes l LEFT JOIN op.asig_vehiculo a USING (fuente,corte)
GROUP BY l.fuente,l.corte;

CREATE VIEW bi.v_cartera AS
WITH desglose AS (
  SELECT fuente, corte, id_cliente, count(*) AS bodegas_enlazadas,
         sum(facturas_abiertas) AS facturas_en_desgloses
  FROM op.cuenta_bodega GROUP BY fuente,corte,id_cliente
)
SELECT h.fuente, h.corte, h.id_cliente, h.saldo_adeudado, h.saldo_favor,
       h.anticipos, coalesce(d.bodegas_enlazadas,0) AS bodegas_enlazadas,
       d.facturas_en_desgloses
FROM op.cuenta h JOIN bi.v_cortes l USING (fuente,corte)
LEFT JOIN desglose d USING (fuente,corte,id_cliente);
```

</details>

## 3. Estrategia de calidad, ampliación y analítica

### 3.1. Ingesta incremental y conciliación [Propuesto]

1. **Registrar el origen.** Crear un intento en `ing.ejecucion` y guardar el archivo original bajo control de acceso. Calcular `hash_archivo` sobre sus bytes. Para cada ambiente, calcular `hash_contenido` sobre JSON canónico UTF-8 con claves ordenadas, representación numérica determinista y arreglos en orden original. `version_reglas` identifica también el diccionario de catálogos, la versión cartográfica aplicable y las reglas de precisión. Usar alias internos para las claves de la raíz.
2. **Repetir sin duplicar.** Bloquear la fila de `ing.fuente` con `SELECT … FOR UPDATE` dentro de una transacción. Buscar (fuente, hash_contenido, version_reglas). Si ya está procesado, vincular el intento al corte existente. Si quedó en `recibido` tras una caída, reanudar tras comprobar que ninguna ejecución lo mantiene bloqueado. Para una revisión nueva, asignar `coalesce(max(corte),0)+1` bajo el mismo bloqueo por fuente. Hacer atómica la escritura de hijos y su promoción. Registrar el intento fallido tras el rollback.
3. **Verificar cobertura.** En este extracto, `desde=0`, `limite=200` y `total=106`. Conservar todas las filas y cotejar multiconjuntos de (RUC, razón social) del listado y de los sobres. El listado y la colección de respuestas tienen ordinales propios. Repetir la consulta de un 409 exige el discriminador confirmado por Loja Gas. Una página fallida queda como corte fallido. Si `total` excede lo recibido, registrar truncamiento y detener la publicación completa.
4. **Normalizar en orden de dependencia.** Cargar catálogos aprobados, maestros, observación del distribuidor, bodegas y recursos, puentes, cupos y cuentas. Emparejar `idDistribuidor` con el RUC validado del sobre y resolver `idCliente`. Repeticiones idénticas del mismo recurso comparten maestro. Una misma clave con atributos incompatibles en el mismo corte genera hallazgo y retiene las relaciones afectadas hasta adjudicación. Los registros privados quedan rastreables desde corte, índice de respuesta, ID del hijo y ruta del original.
5. **Promover por revisión.** Las FK bloquean hijos huérfanos. Una anomalía local retiene el hijo o excluye el indicador correspondiente y permite una publicación `parcial` si un responsable la acepta con sus conteos. Un error de ambiente, una paginación incompleta o una identidad de corte indeterminada impide la promoción completa. Una corrección con la misma fecha crea otro corte. Bajo el bloqueo de la fuente, pasar el anterior a `sustituido` y promover el nuevo en la misma transacción. El índice único parcial impide dos revisiones visibles para el mismo instante.
6. **Avanzar entre extracciones.** Hoy se dispone de una página y de marcas de observación. Se propone reextraer por lotes, comparar contenido y conservar cortes aprobados. La ausencia de un recurso en un lote parcial significa «sin observación». Para habilitar una carga incremental por mutaciones se requiere un cursor estable del proveedor, su orden, solape, paginación, mecanismo de bajas y garantía de completitud. Persistir el cursor solo al confirmar toda la transacción. Para varias páginas, incorporar **[Propuesto]** `ing.pagina(fuente,corte,nro,desde,limite,total,fecha,hash,estado)` y extender los ordinales de listado por página antes de habilitar ese modo.

### Controles de admisión y evidencia del corte

| Regla | Evidencia medida | Tratamiento y efecto en BI |
| --- | --- | --- |
| Identidad y disponibilidad | 106 sobres, 104 con detalle. Ambos 409 tienen el mismo RUC y las dos apariciones llevan razones sociales distintas. `R.codigo` viene vacío en los 106 sobres. | Guardar errores y apariciones. Los indicadores por distribuidor cuentan identidades validadas. Distinguir la cobertura de 104/105 RUC del éxito de 104/106 intentos. |
| Tipos, campos vacíos y catálogos | IDs en texto, estado HTTP entero, booleanos JSON y cantidades enteras. Hay 76 nombres de conductor vacíos en vehículo junto con 76 ID nulos. Las cédulas observadas miden 10 o 13 dígitos. | Preservar literales en crudo. Aplicar limpieza de espacios solo a las claves derivadas, con cotejo ante colisiones. Distinguir ausente, nulo, blanco y arreglo vacío. Desconocidos de catálogo se revisan antes de cargar al núcleo. |
| Fechas y precisión | Un solo mes. Importes con una o dos posiciones decimales, capacidad con una, coordenadas con hasta cinco. Un mes y un instante son semánticamente distintos. | Parsear decimales sin pasar por coma flotante en el ingestor definitivo. Rechazar exceso de precisión antes del cast para evitar redondeo silencioso. Validar fechas reales y zonas. Codificar `periodo` como primer día del mes únicamente para el eje mensual. |
| Identidad múltiple y nombres repetidos | 208 asignaciones de vehículo y 327 de conductor. Las parejas distribuidor–recurso son distintas. 76 asignaciones carecen de conductor. | Conductor nulo válido. Cuando esté informado, la FK compuesta exige el mismo corte y titular. Contar el vehículo una vez al medir tamaño de flota y una vez por enlace al medir adscripciones. |
| Ubicación | De 134 bodegas, 20 no tienen par, tres pares exceden límites físicos y 111 están en rango. La API aporta ubicación de bodega. | Conservar coordenadas anómalas en crudo con hallazgo, emitir una observación de calidad por bodega. Para el cruce, validar el CRS, la edición y topología. Evaluar el punto (longitud, latitud) contra todos los polígonos. Cero coincidencias da `fuera`, una da `unica` y varias dan `ambigua`, incluido un límite compartido. |
| Cupo y redondeo | 98/100 cabeceras y 232/235 líneas cumplen asignado − consumido = disponible. Las 235 líneas cumplen inicial + ajuste = asignado en este corte. | Conservar valores fuente. La igualdad principal es exacta para estos enteros. Para utilización, exigir conciliación, no negatividad y asignado positivo. Los ajustes conservan su signo. Revisar sobregiros o tolerancias con Loja Gas antes de modificar la regla. |
| Cartera y documentos | 73/75 referencias financieras por bodega son conciliables. En ARCH, 94/104 distribuidores y 123/134 bodegas informan fecha de autorización. | Retener solo los dos desgloses sin enlace y registrar su ruta. Señalar fechas invertidas o no parseables. La vigencia administrativa requiere reglas y autoridad de referencia. |
| Observabilidad | Se conserva el byte original y la lectura lógica. | `ing.hallazgo` identifica (fuente, corte, ruta, regla). `ing.revision` añade autor, fecha y decisión para cada seguimiento. La interfaz puede reconstruir la bandeja de v6.1 con evidencia real. |

### 3.2. Historia, seguridad y crecimiento [Propuesto]

**Historial reproducible.** Las tablas `*_corte` conservan el valor observado en cada extracción. La última observación conocida de una bodega en una fecha se obtiene de los cortes aprobados de su fuente, conservando la hora del detalle y el estado de cobertura. Para comparar dos meses se elige un corte por mes según una política común de cierre y zona acordada. Los saldos y cupos son instantáneas semiaditivas. Acumular varios cortes del mismo mes duplicaría magnitudes.

**Evolución de dimensiones.** Si el volumen de cambios justifica SCD tipo 2, separar primero producto o distribuidor en versiones con clave subrogada, clave de negocio por fuente, atributos, huella y vigencia semiabierta `[desde, hasta)`. Prohibir solapamientos, cerrar la versión anterior y abrir otra solo al cambiar atributos. Una llegada tardía obliga a recalcular los intervalos y sus enlaces en una transacción. Hasta disponer de fechas efectivas del negocio, la vigencia representa observación técnica. El corte original se conserva para auditoría.

**Acceso y rendimiento.** Las razones sociales, RUC, cédulas, placas, nombres, direcciones, coordenadas exactas, textos de error, documentos ARCH y saldos individuales quedan en esquemas restringidos. El servicio de carga recibe permisos de escritura. Los registros operativos admitidos se tratan como solo anexables y las correcciones se materializan en otro corte. Las cuentas de consulta se limitan por función y territorio autorizado en servidor. Para paneles compartidos, publicar únicamente agregados autorizados con reglas de supresión de grupos pequeños y control de deducción por diferencia. La política de retención del crudo, el acceso a copias y su borrado deben acordarse con el responsable del dato.

Las PK e índices del DDL cubren accesos por fuente, corte, recurso y provincia. Medir cardinalidad y planes antes de añadir particiones. Si crecen el histórico o las consultas, particionar las tablas de mayor volumen por fuente y rangos de corte y materializar el resumen provincial por corte tras la promoción. Un índice espacial GiST sobre polígonos válidos permitiría acelerar el cruce al habilitar PostGIS. En el diseño base, la geometría se conserva como GeoJSON versionado y el cruce se calcula fuera de las siete vistas.

### Ampliaciones condicionadas a otra fuente

| Entidad o recurso [Propuesto] | Grano, claves y atributos mínimos [Propuesto] | Condición para habilitarlo |
| --- | --- | --- |
| `ref.canton` | Una geometría por (versión, código cantonal), FK a provincia de igual versión, nombre y geometría. | Cartografía oficial o aprobada, CRS, licencia y fecha. Validar localidades de v6.1 contra códigos reales. |
| `venta` y `venta_linea` | Cabecera (fuente, ID de documento), fecha, estado, moneda y cliente autorizado. Línea (documento, número), producto FK, cantidad decimal, unidad, importe y referencia de bodega cuando exista. | Fuente transaccional, reversos y reglas de neto. Habilita facturación y series comerciales reales. |
| `cliente_final` y `punto_competidor` | Una identidad de la respectiva fuente, fecha de observación y localización autorizada. El tipo de punto se conserva como categoría analítica. | Origen verificable para cada población, permisos y deduplicación. Permite reconstruir capas diferenciadas. |
| `indicador_demanda` | Un valor por (fuente, territorio, período, tipo de indicador), con unidad, universo y método. | Denominador de mercado, competencia y ponderaciones aprobadas antes de calcular cobertura o un ranking. |
| `posicion_vehiculo` y `adscripcion_bodega_vehiculo` | Una lectura con ID de evento, FK a vehículo, instante y par geográfico. Una adscripción explícita por vehículo, bodega e intervalo de vigencia. | GPS o despachos autorizados y una asignación logística identificable. El titular común solo prueba una relación con el distribuidor. |

### 3.3. Indicadores y consultas [Derivado]

| Pregunta de negocio | Grano, cálculo y lectura de la muestra |
| --- | --- |
| ¿Qué proporción del listado tiene detalle utilizable? | RUC listados distintos con detalle / RUC listados distintos, por ambiente y corte. **104/105 = 99,05 %**. Publicar también las 106 filas y los dos 409. |
| ¿Qué parte de la red puede entrar al cruce cartográfico? | Bodegas con par válido / bodegas observadas. **111/134 = 82,84 %**. Se recibieron pares en 114/134. El porcentaje de bodegas asignadas a una provincia precisa polígonos efectivamente contrastados. |
| ¿Cómo se utiliza el cupo? | Para un mismo nivel, corte, mes y unidad compatible, `100 × Σ consumido / Σ asignado` entre filas conciliadas de asignación positiva. Hay 98 cabeceras y 232 líneas elegibles en sus respectivos universos. La consulta de producto evita mezclar presentaciones y conserva el recuento de exclusiones. |
| ¿Cuántas asignaciones tienen conductor? | Asignaciones con ID enlazado / total de asignaciones de vehículo. **132/208 = 63,46 %**. El tamaño de flota es de 136 vehículos distintos. |
| ¿Qué cartera puede desglosarse? | Una fila por cuenta con recuento previo de hijos válidos. **104 cabeceras y 73 desgloses enlazados**. La suma de facturas se refiere a desgloses admitidos. Un arreglo vacío no acredita saldo cero. La moneda requiere confirmación. |

Las consultas se parametrizan con `$1` = alias de ambiente, `$2` = número de corte aprobado o parcial y, cuando aplica, `$3` = primer día del mes (por ejemplo, `2026-12-01`). Se prevé acceso interno para estas consultas. La tasa se calcula sobre las sumas del grupo. Los recuentos distintos de distribuidores se recalculan al agrupar varias zonas porque un titular puede aparecer en más de una.

**Cobertura del detalle por identidad**

```sql
SELECT filas_listadas, ruc_listados, ruc_con_detalle, respuestas_409,
       round(100.0 * ruc_con_detalle / nullif(ruc_listados,0),2) AS pct_detalle
FROM bi.v_calidad_detalle
WHERE fuente=$1 AND corte=$2;
```

**Utilización de cupo por producto en un corte y un mes**

```sql
SELECT id_producto, producto, count(*) AS lineas_recibidas,
       count(*) FILTER (WHERE conciliado AND asignado > 0) AS lineas_elegibles,
       round(100.0 * sum(consumido) FILTER (WHERE conciliado AND asignado > 0)
             / nullif(sum(asignado) FILTER (WHERE conciliado AND asignado > 0),0),2)
         AS pct_utilizacion
FROM bi.v_cupo_producto
WHERE fuente=$1 AND corte=$2 AND periodo=$3::date
GROUP BY id_producto,producto
ORDER BY id_producto;
```

**Bodegas y calidad de la localización**

```sql
SELECT version_geo, provincia, estado_ubicacion, bodegas, distribuidores,
       activas_sin_bloqueo, activas_bloqueadas, inactivas
FROM bi.v_red_provincial
WHERE fuente=$1 AND corte=$2
ORDER BY provincia NULLS LAST, estado_ubicacion;
```

**Asignaciones con conductor identificado**

```sql
SELECT vehiculos_distintos, asignaciones, asignaciones_sin_conductor,
       round(100.0 * asignaciones_con_conductor / nullif(asignaciones,0),2)
         AS pct_asignaciones_con_conductor
FROM bi.v_flota WHERE fuente=$1 AND corte=$2;
```

## 4. Resumen ejecutivo de los datos del modelo

| Grupo | Volumen estructural [Propuesto] | Alcance |
| --- | ---: | --- |
| Control de origen, captura y calidad | 7 tablas en `ing` | Fuente, lote, ejecución, listado, respuesta, hallazgo y revisión. |
| Catálogos y cartografía | 5 tablas en `ref` | Tres catálogos de negocio, una edición cartográfica y sus provincias. |
| Maestras operativas | 5 tablas en `op` | Identidad de distribuidor, bodega, producto, vehículo y conductor. |
| Observaciones y relaciones operativas | 14 tablas en `op` | Estado por corte, documentación, ubicación, adscripciones, cupos y cuentas. El grano corresponde a observaciones del extracto. |
| Datos y consultas analíticas | 1 tabla derivada y 7 vistas en `bi` | Cruce provincial versionado y consultas de cortes, detalle, cupos de cabecera, cupos de producto, red, flota y cartera. |
| **Total base** | **32 tablas físicas y 7 vistas** | Las ampliaciones condicionadas a nuevas fuentes quedan fuera del total. |

v8 recupera de v6.1 la organización territorial y la revisión de calidad. De v7 conserva los maestros, los dos niveles de cupo y cuenta y las relaciones N:M. Añade una unidad de observación común, claves que respetan al titular, trazabilidad hasta la respuesta original y denominadores explícitos para BI. Con un segundo corte comparable podrán medirse cambios observados entre extracciones.

**Verificación del diseño.** El DDL, las siete vistas y las cuatro consultas anteriores se ejecutaron con el JSON suministrado en una instancia local en memoria de PostgreSQL mediante PGlite. Se comprobaron los conteos de las tablas y de las vistas, las exclusiones aritméticas y seis rechazos deliberados, entre ellos una asignación a conductor ajeno, una referencia a bodega de otro titular, una latitud inválida y dos intentos de duplicación. La prueba trató el lote utilizable como **parcial** y dejó sin cruce los 111 pares en rango, pues los tres insumos describen los límites sin aportar los polígonos geográficos necesarios para ejecutarlo. En total pasaron **40 comprobaciones**. Quedan por validar con Loja Gas las unidades, la moneda, la identidad de datos ambiguos y las reglas de producción, y con infraestructura los permisos y el rendimiento a escala.

Para revisar cada transformación con el proveedor se puede consultar el [inventario de integración v8](02_Inventario_integracion_v8.md).

