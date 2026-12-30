-- Propuesta de modelo de datos del back-end · BaseDatosAnalitica
-- PostgreSQL 16 + PostGIS 3. Coordenadas en WGS84 (SRID 4326).
-- Borrador para revisar con el rol de base de datos.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE SCHEMA IF NOT EXISTS territorio;  -- límites y demografía
CREATE SCHEMA IF NOT EXISTS comercial;   -- empresas, distribuidores, bodegas y cupos
CREATE SCHEMA IF NOT EXISTS operacion;   -- sincronización, calidad y geocodificación
CREATE SCHEMA IF NOT EXISTS acceso;      -- usuarios, roles, territorio y auditoría
CREATE SCHEMA IF NOT EXISTS analitica;   -- indicadores y recomendaciones

-- =====================================================================
-- TERRITORIO
-- Claves según la División Político Administrativa (DPA) del INEC:
-- provincia 2 dígitos, cantón 4 y parroquia 6.
-- =====================================================================

CREATE TABLE territorio.provincia (
    codigo_dpa  char(2)     PRIMARY KEY,
    nombre      text        NOT NULL,
    geom        geometry(MultiPolygon, 4326) NOT NULL
);

CREATE TABLE territorio.canton (
    codigo_dpa           char(4) PRIMARY KEY,
    provincia_codigo_dpa char(2) NOT NULL REFERENCES territorio.provincia,
    nombre               text    NOT NULL,
    geom                 geometry(MultiPolygon, 4326) NOT NULL
);

CREATE TABLE territorio.parroquia (
    codigo_dpa        char(6) PRIMARY KEY,
    canton_codigo_dpa char(4) NOT NULL REFERENCES territorio.canton,
    nombre            text    NOT NULL,
    area              text    CHECK (area IN ('urbana', 'rural')),
    geom              geometry(MultiPolygon, 4326) NOT NULL
);

-- Demanda estimada: población y hogares del censo por parroquia.
CREATE TABLE territorio.demografia_parroquia (
    parroquia_codigo_dpa char(6)  NOT NULL REFERENCES territorio.parroquia,
    anio                 smallint NOT NULL,
    poblacion            integer  NOT NULL CHECK (poblacion >= 0),
    hogares              integer  NOT NULL CHECK (hogares >= 0),
    fuente               text     NOT NULL DEFAULT 'INEC Censo 2022',
    PRIMARY KEY (parroquia_codigo_dpa, anio)
);

CREATE INDEX ON territorio.provincia USING gist (geom);
CREATE INDEX ON territorio.canton    USING gist (geom);
CREATE INDEX ON territorio.parroquia USING gist (geom);

-- =====================================================================
-- COMERCIAL
-- =====================================================================

CREATE TABLE comercial.empresa (
    id       text PRIMARY KEY,                 -- emp_lojagas, emp_duragas...
    nombre   text NOT NULL UNIQUE,
    tipo     text NOT NULL CHECK (tipo IN ('propia', 'competidora')),
    odoo_id  text
);

CREATE TABLE comercial.planta (
    id              text PRIMARY KEY,          -- pla_lojagas_catamayo...
    empresa_id      text NOT NULL REFERENCES comercial.empresa,
    nombre          text NOT NULL,
    localidad       text,
    geom            geometry(Point, 4326) NOT NULL,
    distancia_km    numeric(7,1),              -- normalizado desde la descripción del KML
    tiempo_horas    numeric(5,2),
    fuente          text NOT NULL              -- archivo de origen
);

-- Distribuidores propios (API de Odoo) y de la competencia (KML).
CREATE TABLE comercial.distribuidor (
    id              text PRIMARY KEY,          -- RUC para Lojagas; id del KML para competencia
    empresa_id      text REFERENCES comercial.empresa,   -- NULL mientras no se vincule (p. ej. ENI)
    empresa_fuente  text NOT NULL,             -- nombre tal como llega en la fuente
    ruc             text,
    razon_social    text NOT NULL,
    odoo_id_cliente text,
    estado_cartera  text,                      -- 'Al Dia', 'Bloqueado'
    fuente          text NOT NULL CHECK (fuente IN ('odoo', 'kml')),
    actualizado_en  timestamptz NOT NULL DEFAULT now()
);

-- Punto físico de distribución. Los distribuidores de la competencia tienen una sola bodega.
CREATE TABLE comercial.bodega (
    id                   text PRIMARY KEY,     -- idBodega de Odoo o id del KML
    distribuidor_id      text NOT NULL REFERENCES comercial.distribuidor ON DELETE CASCADE,
    nombre               text NOT NULL,
    direccion            text,                 -- sin nombres ni teléfonos personales
    codigo               text,
    tipo_distribuidor    text CHECK (tipo_distribuidor IN ('meta', 'cupo')),
    activa               boolean NOT NULL DEFAULT true,
    bloqueada            boolean NOT NULL DEFAULT false,
    geom                 geometry(Point, 4326),               -- NULL si no tiene coordenadas válidas
    geom_origen          text CHECK (geom_origen IN ('fuente', 'corregida', 'geocodificada', 'manual')),
    provincia_codigo_dpa char(2) REFERENCES territorio.provincia,  -- asignadas con ST_Contains
    canton_codigo_dpa    char(4) REFERENCES territorio.canton,
    parroquia_codigo_dpa char(6) REFERENCES territorio.parroquia,
    actualizado_en       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON comercial.bodega USING gist (geom);
CREATE INDEX ON comercial.bodega (provincia_codigo_dpa);
CREATE INDEX ON comercial.bodega (canton_codigo_dpa);
CREATE INDEX ON comercial.bodega (distribuidor_id);

CREATE TABLE comercial.producto (
    id        text PRIMARY KEY,                -- idProducto de Odoo
    codigo    text,
    nombre    text NOT NULL,                   -- CILINDRO GLP DOMESTICO 15 KG...
    segmento  text NOT NULL CHECK (segmento IN ('domestico', 'industrial', 'montacarga')),
    peso_kg   numeric(5,1) NOT NULL CHECK (peso_kg > 0)
);

-- Foto mensual del cupo por bodega y producto. Cada sincronización actualiza el mes en curso
-- y los meses anteriores quedan como histórico.
CREATE TABLE comercial.cupo_mensual (
    bodega_id      text    NOT NULL REFERENCES comercial.bodega ON DELETE CASCADE,
    producto_id    text    NOT NULL REFERENCES comercial.producto,
    periodo        date    NOT NULL CHECK (extract(day FROM periodo) = 1),  -- primer día del mes
    tipo           text    NOT NULL CHECK (tipo IN ('meta', 'cupo')),
    asignado       integer NOT NULL,
    consumido      integer NOT NULL,
    disponible     integer NOT NULL,
    inicial        integer,
    ajuste         integer,
    sincronizacion_id bigint,                  -- FK definida más abajo
    PRIMARY KEY (bodega_id, producto_id, periodo)
);

CREATE INDEX ON comercial.cupo_mensual (periodo);

-- =====================================================================
-- OPERACIÓN: sincronización, calidad y geocodificación
-- =====================================================================

CREATE TABLE operacion.sincronizacion (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fuente         text NOT NULL CHECK (fuente IN ('odoo', 'kml_competencia', 'kml_plantas', 'censo', 'limites')),
    disparada_por  text NOT NULL,              -- 'programada' o id del usuario
    inicio         timestamptz NOT NULL DEFAULT now(),
    fin            timestamptz,
    estado         text NOT NULL DEFAULT 'en_curso'
                   CHECK (estado IN ('en_curso', 'completada', 'con_errores', 'fallida')),
    leidos         integer NOT NULL DEFAULT 0,
    insertados     integer NOT NULL DEFAULT 0,
    actualizados   integer NOT NULL DEFAULT 0,
    rechazados     integer NOT NULL DEFAULT 0,
    mensaje        text
);

ALTER TABLE comercial.cupo_mensual
    ADD FOREIGN KEY (sincronizacion_id) REFERENCES operacion.sincronizacion;

-- Bandeja de calidad del módulo M4.
CREATE TABLE operacion.incidencia_calidad (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    entidad           text NOT NULL CHECK (entidad IN ('bodega', 'distribuidor', 'planta', 'cupo')),
    entidad_id        text NOT NULL,
    tipo              text NOT NULL CHECK (tipo IN (
                          'sin_coordenadas', 'coordenada_fuera_de_rango', 'signo_invertido',
                          'fuera_de_region', 'empresa_sin_vincular', 'duplicado', 'error_fuente')),
    detalle           jsonb,                    -- valores originales para revisión
    estado            text NOT NULL DEFAULT 'pendiente'
                      CHECK (estado IN ('pendiente', 'corregida', 'revisada', 'descartada')),
    sincronizacion_id bigint REFERENCES operacion.sincronizacion,
    creada_en         timestamptz NOT NULL DEFAULT now(),
    revisada_por      bigint,                   -- FK a acceso.usuario, definida más abajo
    revisada_en       timestamptz
);

CREATE INDEX ON operacion.incidencia_calidad (estado);
CREATE UNIQUE INDEX ON operacion.incidencia_calidad (entidad, entidad_id, tipo) WHERE estado = 'pendiente';

CREATE TABLE operacion.geocodificacion_trabajo (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    creado_por   bigint,                        -- FK a acceso.usuario
    creado_en    timestamptz NOT NULL DEFAULT now(),
    terminado_en timestamptz,
    estado       text NOT NULL DEFAULT 'pendiente'
                 CHECK (estado IN ('pendiente', 'en_curso', 'completado', 'fallido')),
    total        integer NOT NULL DEFAULT 0,
    ubicadas     integer NOT NULL DEFAULT 0,
    sin_ubicar   integer NOT NULL DEFAULT 0
);

-- Caché de Nominatim para no repetir consultas.
CREATE TABLE operacion.geocodificacion_cache (
    direccion_normalizada text PRIMARY KEY,
    geom                  geometry(Point, 4326),   -- NULL si no se encontró
    proveedor             text NOT NULL DEFAULT 'nominatim',
    consultada_en         timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- ACCESO
-- La identidad la emite el proveedor de identidad. Aquí solo se guarda
-- el rol y el territorio que el APIGateway aplica en cada consulta.
-- =====================================================================

CREATE TABLE acceso.rol (
    codigo  text PRIMARY KEY,                  -- invitado, gerente, jefe, analista, operador, admin
    nombre  text NOT NULL
);

CREATE TABLE acceso.rol_modulo (
    rol_codigo text NOT NULL REFERENCES acceso.rol,
    modulo     text NOT NULL CHECK (modulo IN ('home', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6')),
    PRIMARY KEY (rol_codigo, modulo)
);

CREATE TABLE acceso.usuario (
    id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sub_identidad  text NOT NULL UNIQUE,       -- "sub" del JWT
    correo         text NOT NULL UNIQUE,
    nombre         text NOT NULL,
    rol_codigo     text NOT NULL REFERENCES acceso.rol,
    activo         boolean NOT NULL DEFAULT true,
    creado_en      timestamptz NOT NULL DEFAULT now()
);

-- Territorio visible. Sin filas, el usuario ve todo el ámbito (Loja y Zamora Chinchipe).
CREATE TABLE acceso.usuario_territorio (
    usuario_id           bigint  NOT NULL REFERENCES acceso.usuario ON DELETE CASCADE,
    provincia_codigo_dpa char(2) REFERENCES territorio.provincia,
    canton_codigo_dpa    char(4) REFERENCES territorio.canton,
    CHECK (num_nonnulls(provincia_codigo_dpa, canton_codigo_dpa) = 1),
    UNIQUE (usuario_id, provincia_codigo_dpa, canton_codigo_dpa)
);

CREATE TABLE acceso.auditoria (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  bigint REFERENCES acceso.usuario,
    accion      text NOT NULL,                 -- GET /territorial/coverage, POST /geocoding/jobs...
    filtros     jsonb,
    resultado   smallint,                      -- código HTTP
    ocurrida_en timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON acceso.auditoria (usuario_id, ocurrida_en);

ALTER TABLE operacion.incidencia_calidad
    ADD FOREIGN KEY (revisada_por) REFERENCES acceso.usuario;
ALTER TABLE operacion.geocodificacion_trabajo
    ADD FOREIGN KEY (creado_por) REFERENCES acceso.usuario;

INSERT INTO acceso.rol (codigo, nombre) VALUES
    ('invitado', 'Invitado'),
    ('gerente',  'Gerencia General'),
    ('jefe',     'Jefatura Comercial'),
    ('analista', 'Analista Comercial'),
    ('operador', 'Operaciones'),
    ('admin',    'Administración');

-- Matriz de acceso del prototipo v7.
INSERT INTO acceso.rol_modulo (rol_codigo, modulo) VALUES
    ('invitado','home'),('invitado','m1'),('invitado','m2'),
    ('gerente','home'),('gerente','m1'),('gerente','m2'),('gerente','m3'),('gerente','m5'),('gerente','m6'),
    ('jefe','home'),('jefe','m1'),('jefe','m2'),('jefe','m3'),('jefe','m5'),('jefe','m6'),
    ('analista','home'),('analista','m1'),('analista','m2'),('analista','m3'),('analista','m4'),('analista','m5'),('analista','m6'),
    ('operador','home'),('operador','m1'),('operador','m2'),('operador','m3'),('operador','m4'),('operador','m6'),
    ('admin','home'),('admin','m1'),('admin','m2'),('admin','m3'),('admin','m4'),('admin','m5'),('admin','m6');

-- =====================================================================
-- ANALÍTICA
-- Se refresca al terminar cada sincronización.
-- =====================================================================

-- Hogares por cantón (último año de censo disponible).
CREATE VIEW analitica.v_demanda_canton AS
SELECT p.canton_codigo_dpa,
       sum(d.poblacion) AS poblacion,
       sum(d.hogares)   AS hogares
FROM territorio.demografia_parroquia d
JOIN territorio.parroquia p ON p.codigo_dpa = d.parroquia_codigo_dpa
WHERE d.anio = (SELECT max(anio) FROM territorio.demografia_parroquia)
GROUP BY p.canton_codigo_dpa;

-- Oferta de Lojagas por cantón, mes y producto (filtro "Producto" del prototipo).
CREATE MATERIALIZED VIEW analitica.mv_oferta_canton_producto AS
SELECT b.canton_codigo_dpa,
       c.periodo,
       c.producto_id,
       count(DISTINCT b.id) FILTER (WHERE b.activa AND NOT b.bloqueada) AS bodegas_activas,
       sum(c.consumido)                AS cilindros_consumidos,
       sum(c.consumido * p.peso_kg)    AS kg_consumidos
FROM comercial.cupo_mensual c
JOIN comercial.bodega b       ON b.id = c.bodega_id
JOIN comercial.producto p     ON p.id = c.producto_id
JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
WHERE d.empresa_id = 'emp_lojagas'
  AND b.canton_codigo_dpa IS NOT NULL
GROUP BY b.canton_codigo_dpa, c.periodo, c.producto_id;

CREATE UNIQUE INDEX ON analitica.mv_oferta_canton_producto (canton_codigo_dpa, periodo, producto_id);

-- Indicadores por cantón y mes para M1 y M5.
-- cobertura: kg por hogar del cantón frente al promedio regional (100 = promedio, tope 100).
-- brecha = 100 - cobertura. demanda: hogares del cantón frente al cantón con más hogares.
CREATE MATERIALIZED VIEW analitica.mv_indicador_canton AS
WITH oferta AS (
    SELECT o.canton_codigo_dpa, o.periodo,
           sum(o.kg_consumidos) AS kg_consumidos
    FROM analitica.mv_oferta_canton_producto o
    GROUP BY o.canton_codigo_dpa, o.periodo
),
bodegas AS (
    SELECT b.canton_codigo_dpa,
           count(*) FILTER (WHERE d.empresa_id = 'emp_lojagas' AND b.activa AND NOT b.bloqueada) AS bodegas_lojagas,
           count(*) FILTER (WHERE e.tipo = 'competidora' OR d.empresa_id IS NULL)              AS bodegas_competencia
    FROM comercial.bodega b
    JOIN comercial.distribuidor d ON d.id = b.distribuidor_id
    LEFT JOIN comercial.empresa e ON e.id = d.empresa_id
    WHERE b.canton_codigo_dpa IS NOT NULL
    GROUP BY b.canton_codigo_dpa
),
periodos AS (
    SELECT DISTINCT periodo FROM comercial.cupo_mensual
),
base AS (
    SELECT c.codigo_dpa AS canton_codigo_dpa,
           c.provincia_codigo_dpa,
           c.nombre,
           pe.periodo,
           coalesce(dm.hogares, 0)               AS hogares,
           coalesce(bo.bodegas_lojagas, 0)       AS bodegas_lojagas,
           coalesce(bo.bodegas_competencia, 0)   AS bodegas_competencia,
           coalesce(o.kg_consumidos, 0)          AS kg_consumidos
    FROM territorio.canton c
    CROSS JOIN periodos pe
    LEFT JOIN analitica.v_demanda_canton dm ON dm.canton_codigo_dpa = c.codigo_dpa
    LEFT JOIN bodegas bo                    ON bo.canton_codigo_dpa = c.codigo_dpa
    LEFT JOIN oferta o                      ON o.canton_codigo_dpa = c.codigo_dpa AND o.periodo = pe.periodo
),
ratios AS (
    SELECT b.*,
           b.kg_consumidos / nullif(b.hogares, 0) AS kg_por_hogar,
           sum(b.kg_consumidos) OVER w / nullif(sum(b.hogares) OVER w, 0) AS kg_por_hogar_regional,
           max(b.hogares) OVER w AS hogares_max
    FROM base b
    WINDOW w AS (PARTITION BY b.periodo)
)
SELECT r.canton_codigo_dpa,
       r.provincia_codigo_dpa,
       r.nombre,
       r.periodo,
       r.hogares,
       r.bodegas_lojagas,
       r.bodegas_competencia,
       r.kg_consumidos,
       round(least(100, 100 * coalesce(r.kg_por_hogar, 0) / nullif(r.kg_por_hogar_regional, 0)))       AS cobertura,
       round(100 - least(100, 100 * coalesce(r.kg_por_hogar, 0) / nullif(r.kg_por_hogar_regional, 0))) AS brecha,
       round(100.0 * r.hogares / nullif(r.hogares_max, 0))                                               AS demanda
FROM ratios r;

CREATE UNIQUE INDEX ON analitica.mv_indicador_canton (canton_codigo_dpa, periodo);

-- Resultado de MotorRecomendacion. El puntaje final con el peso del control
-- deslizante lo calcula el front-end con brecha y demanda.
CREATE TABLE analitica.recomendacion (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    canton_codigo_dpa char(4)  NOT NULL REFERENCES territorio.canton,
    periodo           date     NOT NULL,
    tipo              text     NOT NULL CHECK (tipo IN ('expansion', 'reforzar_cobertura', 'vigilar_competencia')),
    brecha            smallint NOT NULL,
    demanda           smallint NOT NULL,
    puntaje_base      smallint NOT NULL,       -- con peso 50/50
    punto_sugerido    geometry(Point, 4326),   -- opcional: centro de k-means
    motivo            text     NOT NULL,       -- explicación legible
    version_modelo    text     NOT NULL,
    generada_en       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX ON analitica.recomendacion (periodo, puntaje_base DESC);
