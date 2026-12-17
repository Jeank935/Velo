# LOJAGAS · Inventario de integración de datos v8

**Entregable 2 · Documento de validación con el proveedor · 17 de diciembre de 2026**

Este inventario indica, campo por campo, **qué se recibe, adónde ingresa y qué condición permite usarlo en analítica**. El alcance inmediato es el corte de distribuidores, bodegas, cupos, asignaciones de flota y cartera del 14 de diciembre de 2026. Quedan identificados los datos que requieren autorización, aclaración del contrato o una fuente adicional.

## 1. Resumen por origen

| Origen | Qué puede integrarse | Decisión de alcance |
| --- | --- | --- |
| **JSON · directo** | Listado y respuestas por ambiente, RUC e IDs, atributos de distribuidor y bodega, estados y motivos, fechas, componentes de cupos, recursos y saldos. | Captura íntegra restringida. Los identificadores se preservan como texto. La salida de validación utiliza cifras agregadas. |
| **JSON · transformado o desanidado** | ARCH a dos niveles, ubicación, producto, cupos de bodega, adscripciones de vehículos y conductores, cabecera de cuenta y desgloses. | El detalle padre aporta el titular, el mes y el instante. Cada bloque conserva su grano. Se validan pertenencia, repetición y referencias antes de publicar. |
| **v6.1 · recuperable** | Identidad provincial `shapeISO`, nombre y propiedades cartográficas, filtros territoriales y trazabilidad de revisión. | Se rescatan estructura y función. La carga de límites requiere el archivo geográfico y una versión aprobada. Las 240 filas e importes simulados permanecen como material de prueba. |
| **v7 · conservado** | Distinción distribuidor/bodega, catálogo de producto, cupos a dos niveles, N:M de flota y dos niveles financieros. | El ER aporta semántica y cardinalidades. El valor operativo se lee del JSON y lleva fuente y corte en v8. |
| **[Propuesto] / [Derivado]** | Identificador de corte, ordinales de carga, huellas, revisión, estados de calidad, cruce provincial, historial y vistas analíticas. | Los genera la plataforma con procedencia explícita. Cantón, ventas, GPS, competencia y demanda quedan condicionados a sus fuentes. |

**Material cotejado.** `LOJAGAS_v6.1_Modelo_Logico_Datos.svg`, `LOJAGAS_Modelo_Datos v7.svg` y `lojagas_crudo_20261214_1810.json`. La huella SHA-256 del JSON es `3b9efbd6be2468f9140b59e3f8e15bba1e5c0ef5075ef3d8d0aace2aec301882`. El extracto contiene dos ambientes, uno con error de listado. En el que responde, la página informa 106 filas, 105 RUC distintos y 104 identidades con detalle. El mes de operación es `2026-12`. La fecha de listado es `2026-12-14T23:07:41Z` y el último detalle es de las `23:10:37Z`.

## 2. Matriz de integración y mapeo

Las rutas utilizan los alias siguientes. Se expande cada alias desde la raíz. Por ejemplo, `Q.disponible` equivale a `$.*.distribuidores[].datos.bodegas[].cupos[].disponible`. `$.*` recorre cada clave de ambiente del archivo y `[]` cada elemento del arreglo. El esquema `ing` conserva la captura restringida, `op` el núcleo operativo, `ref` los catálogos y `bi` las proyecciones de consulta. `clave` significa texto no vacío que conserva ceros iniciales. `NULL` indica ausencia admitida en el destino. Todas las tablas y reglas v8 son **[Propuesto]**. El origen de cada fila distingue los valores directos y las transformaciones **[Derivado]**.

| Alias | Equivalencia exacta | Alias | Equivalencia exacta |
| --- | --- | --- | --- |
| `A` | `$.*` | `P` | `A.primera_pagina` |
| `L` | `P.datos[]` | `R` | `A.distribuidores[]` |
| `D` | `R.datos` | `C` | `D.cliente` |
| `AC` | `C.documentacionARCH` | `B` | `D.bodegas[]` |
| `AB` | `B.documentacionARCH` | `G` | `B.ubicacion` |
| `Q` | `B.cupos[]` | `V` | `D.vehiculos[]` |
| `T` | `D.conductores[]` | `K` | `D.cupo` |
| `E` | `D.estadoCuenta` | `S` | `E.porBodega[]` |

### 2.1. Captura, listado y respuesta

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `A` | `ing.fuente.fuente · ing.lote.crudo` | clave · jsonb | **[Propuesto]** Sustituir el nombre externo por un alias autorizado. Conservar el objeto del ambiente en la zona restringida. | Identifica procedencia y aísla ambientes. |
| JSON | `P` | `ing.lote` | objeto | Leer la rama de paginación o la de error dentro del ambiente. | Estado de la extracción por ambiente. |
| JSON | `P.error` | `ing.lote.error_pagina` | text NULL | Un ambiente trae error y un arreglo de distribuidores vacío. Registrar fallo incluso si no existe fecha de listado. | Disponibilidad de la extracción. |
| JSON | `P.total` | `ing.lote.total` | integer NULL | Total declarado de 106 filas. Contrastar con páginas y recuento bruto antes de deduplicar. | Control de completitud. |
| JSON | `P.limite` | `ing.lote.limite` | integer NULL | 200 en el ambiente con listado. Validar entero positivo. | Control de paginación. |
| JSON | `P.desde` | `ing.lote.desde` | integer NULL | 0 en esta primera página. Tratarlo como desplazamiento. | Cobertura del listado. |
| JSON | `P.fechaCorte` | `ing.lote.fecha_listado` | timestamptz NULL | Leer zona explícita y conservar el instante UTC. Falta en la página con error. | Fecha común para seleccionar el corte. |
| JSON | `P.datos` | `ing.listado.idx` | integer | Desanidar por posición de origen desde 0 **[Derivado]**. Conservar las 106 apariciones. | Rastreo del listado. |
| JSON | `L.ruc` | `ing.listado.ruc` | text NULL | Conservar dígitos y ceros iniciales. Hay 105 valores distintos en 106 filas. | Cotejo de cobertura por identidad. |
| JSON | `L.razonSocial` | `ing.listado.razon_social` | text NULL | Preservar en zona privada. El RUC repetido aparece con dos razones sociales en el listado. | Resolver ambigüedad con la fuente. |
| JSON | `R.ruc` | `ing.respuesta.ruc` | text NULL | Comparar con listado y RUC del detalle antes de admitir un cliente. | Enlace privado del sobre. |
| JSON | `R.razonSocial` | `ing.respuesta.razon_social` | text NULL | Cotejar con listado y detalle exitoso. Nunca identificar por similitud del nombre. | Conciliación entre niveles. |
| JSON | `R.codigo` | `ing.respuesta.codigo` | text NULL | Los 106 son cadenas vacías. Convertir blanco a NULL en la proyección y conservar literal en crudo. | Discriminador pendiente de contrato. |
| JSON | `R.estado` | `ing.respuesta.estado_http` | smallint NULL | 104 respuestas con 200 y dos con 409. Preservar el código observado. | Éxito por intento. |
| JSON | `D.error` | `ing.respuesta.error_detalle` | text NULL | Dos respuestas de error. Acceso restringido al texto. | Diagnóstico y reintento. |
| JSON | `D.codigoRequerido` | `ing.respuesta.codigo_requerido` | boolean NULL | Es verdadero en ambos 409 y no aparece en los 104 detalles exitosos. | Pedir el discriminador correcto. |
| JSON | `A.distribuidores` | `ing.respuesta.idx` | integer | Desanidar por posición propia **[Derivado]**. Cotejar el multiconjunto del listado sin emparejar arreglos por índice. | Evita cruzar respuestas equivocadas. |
| JSON | `R.datos` | `ing.lote.crudo · op.distribuidor_corte` | objeto | Separar el objeto con cliente de la respuesta con error y codigoRequerido. | Preserva fallos de detalle. |

### 2.2. Distribuidor, instante y documentación

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `D.cliente` | `op.distribuidor_corte` | objeto | Una fila para cada uno de los 104 detalles admitidos, enlazada a su sobre. | Ancla de los hechos. |
| JSON | `C.idCliente` | `op.distribuidor.id_cliente · op.distribuidor_corte.id_cliente` | clave | Clave textual opaca por ambiente. Admitir una identidad por corte con respuesta validada. | Distribuidor estable dentro del origen. |
| JSON | `C.ruc` | `op.distribuidor_corte.ruc` | text | Exigir 13 dígitos y coincidencia con R.ruc. Indexar sin imponer unicidad fiscal global. | Validar pertenencia de hijos. |
| JSON | `C.razonSocial` | `op.distribuidor_corte.razon_social` | text | Conservar valor de cada observación. No usar como PK. | Denominación histórica. |
| JSON | `C.estadoCartera` | `op.distribuidor_corte.estado_cartera → ref.estado_cartera.codigo` | clave / FK | **[Derivado]** Diccionario controlado de «Al Dia» y «Bloqueado» a al_dia y bloqueado. | Segmentación por estado. |
| JSON | `C.motivoBloqueo` | `op.distribuidor_corte.motivo_bloqueo` | text NULL | Presente en 6 detalles y ausente en 98. Conservar la distinción en el crudo. | Revisión de cartera. |
| JSON | `C.documentacionVigente` | `ing.lote.crudo` | jsonb · valor null | 104 nulos. Conservar la ruta y aplazar el tipo y la semántica. | Consulta al proveedor sobre vigencia. |
| JSON | `C.tipo` | `ing.lote.crudo` | jsonb · valor null | 104 nulos. No inferir el tipo a partir de la modalidad de una bodega. | Evita una clasificación falsa. |
| JSON | `D.periodo` | `op.distribuidor_corte.periodo` | date | **[Derivado]** Validar AAAA-MM, mes 01–12, guardar primer día. Ambos granos de cupo heredan este mes. | Agrupar observaciones del mismo mes. |
| JSON | `D.fechaCorte` | `op.distribuidor_corte.fecha_detalle` | timestamptz | Leer la zona de cada respuesta. Conservar los 104 instantes y exponerlos a la cuenta por relación. | Frescura y trazabilidad por distribuidor. |
| JSON | `D.departamentos` | `ing.lote.crudo` | jsonb · array | 104 arreglos vacíos. Aplazar el diseño de hijos hasta recibir un ejemplo poblado. | Evita columnas especulativas. |
| JSON | `AC.codigo` | `op.arch_distribuidor.codigo` | text NULL | Conservar como texto. Los códigos ARCH se repiten entre titulares o bodegas. | Identificación documental restringida. |
| JSON | `AC.fechaAutorizacion` | `op.arch_distribuidor.fecha_autorizacion` | date NULL | Validar fecha civil AAAA-MM-DD. Informada en 94 de 104. | Completitud documental. |
| JSON | `AC.fechaExtincion` | `op.arch_distribuidor.fecha_extincion` | date NULL | Validar fecha civil y señalar una extinción anterior a la autorización. Dos valores informados en este nivel. | Revisión de fechas. |
| JSON | `AC.advertencia` | `op.arch_distribuidor.advertencia` | text NULL | Preservar texto de origen. No convertir por sí solo en un estado regulatorio. | Revisión documental. |
| JSON | `C.documentacionARCH` | `op.arch_distribuidor` | objeto → 0..1 fila | Descomponer una documentación por titular y corte. | Trazabilidad ARCH de distribuidor. |

### 2.3. Bodega, ubicación y ARCH

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `D.bodegas` | `op.bodega_corte.id_bodega` | array → filas | 134 observaciones anidadas en 104 detalles. Cada fila queda vinculada al titular del sobre. | Inventario de la red. |
| JSON | `B.idBodega` | `op.bodega.id_bodega · op.bodega_corte.id_bodega` | clave | Única 134 veces en este corte. Clave conservadora por ambiente y titular hasta verificar alcance. | Identidad de bodega. |
| JSON | `B.idDistribuidor` | `op.bodega_corte.id_cliente` | text → clave / FK | Comparar con C.ruc y resolver al C.idCliente del padre. Conservar el RUC de entrada en crudo. | Impide una FK entre identificadores distintos. |
| JSON | `B.codigo` | `op.bodega_corte.codigo` | clave | Conservar texto con cinco caracteres observados. Validar unicidad como diagnóstico hasta confirmar contrato. | Búsqueda operativa. |
| JSON | `B.nombre` | `op.bodega_corte.nombre` | text | Conservar denominación del catálogo por corte. Cotejar con el nombre del desglose financiero. | Etiqueta interna de bodega. |
| JSON | `B.direccion` | `op.bodega_corte.direccion` | text NULL | Texto libre privado. No extraer cantón ni posición de camiones por coincidencia textual. | Contexto operativo autorizado. |
| JSON | `B.tipoDistribuidor` | `op.bodega_corte.tipo_bodega → ref.tipo_bodega.codigo` | clave / FK | Validar contra catálogo propio de la bodega. Se observan cupo y meta. | Segmentar modalidad de la red. |
| JSON | `B.activa` | `op.bodega_corte.activa` | boolean | Aceptar booleano JSON. Conservarlo incluso si la bodega está bloqueada. | Bodegas activas. |
| JSON | `B.bloqueada` | `op.bodega_corte.bloqueada` | boolean | Mantenerlo independiente de activa. Once activas están bloqueadas. | Restricción operativa. |
| JSON | `B.motivoBloqueo` | `op.bodega_corte.motivo_bloqueo` | text NULL | 11 textos y 123 nulos. Conservar el motivo del nivel bodega. | Diagnóstico de bloqueos. |
| JSON | `B.ubicacion` | `op.ubicacion_bodega.estado_par` | clave **[Derivado]** | 134 decisiones de calidad. 20 ausentes, 3 inválidas y 111 con ambos valores en rango. | Completitud y validez por separado. |
| JSON | `G.latitud` | `op.ubicacion_bodega.latitud` | numeric(9,6) NULL | −90 a 90. Admitir solo el par válido, conservar el valor inválido en crudo. | Entrada al cruce territorial. |
| JSON | `G.longitud` | `op.ubicacion_bodega.longitud` | numeric(9,6) NULL | −180 a 180. Mantener el orden longitud, latitud al construir el punto. | Entrada al cruce territorial. |
| JSON | `AB.codigo` | `op.arch_bodega.codigo` | text NULL | Conservar como texto. Los códigos ARCH se repiten entre titulares o bodegas. | Identificación documental restringida. |
| JSON | `AB.fechaAutorizacion` | `op.arch_bodega.fecha_autorizacion` | date NULL | Validar fecha civil AAAA-MM-DD. Informada en 123 de 134. | Completitud documental. |
| JSON | `AB.fechaExtincion` | `op.arch_bodega.fecha_extincion` | date NULL | Validar fecha civil y señalar una extinción anterior a la autorización. Dos valores informados en este nivel. | Revisión de fechas. |
| JSON | `AB.advertencia` | `op.arch_bodega.advertencia` | text NULL | Preservar texto de origen. No convertir por sí solo en un estado regulatorio. | Revisión documental. |
| JSON | `B.documentacionARCH` | `op.arch_bodega` | objeto → 0..1 fila | Descomponer una documentación por bodega y corte. | Trazabilidad ARCH de bodega. |

### 2.4. Cupos y productos

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `D.cupo` | `op.cupo_distribuidor · bi.v_cupo_distribuidor.calidad` | objeto o null → 0..1 fila | 100 objetos y cuatro nulos. La vista conserva los cuatro distribuidores con estado sin_cupo. | Denominador de elegibilidad. |
| JSON | `K.idCupo` | `op.cupo_distribuidor.id_cupo` | clave | Conservar opaco aunque contenga dígitos. No extraer período del identificador. | Referencia de origen. |
| JSON | `K.idDistribuidor` | `op.cupo_distribuidor.id_cliente` | text → clave / FK | Los 100 coinciden con C.ruc. Resolver el FK al idCliente verificado. | Atribución del cupo. |
| JSON | `K.cupoAsignado` | `op.cupo_distribuidor.asignado` | bigint | Entero reportado. Validar integridad del trío antes del KPI. | Base de utilización. |
| JSON | `K.cupoConsumido` | `op.cupo_distribuidor.consumido` | bigint | Entero reportado independiente del importe comercial. | Numerador de utilización. |
| JSON | `K.cupoDisponible` | `op.cupo_distribuidor.disponible` | bigint | Comparar con asignado menos consumido. Conservar el valor recibido incluso ante diferencia. | Conciliación de cabecera. |
| JSON | `K.toleranciaRango` | `ing.lote.crudo` | jsonb · valor null | 100 nulos en los 100 objetos. No adoptar una tolerancia aritmética implícita. | Definir política con Loja Gas. |
| JSON | `B.cupos` | `op.cupo_producto` | array → filas | 235 líneas. 19 bodegas tienen arreglo vacío. Heredar el mes por el detalle padre. | Evita una línea ficticia con cero. |
| JSON | `Q.idProducto` | `op.producto.id_producto · op.cupo_producto.id_producto` | clave | Cuatro identidades. Desduplicar maestro por ambiente y atributos por corte. | Dimensión de producto. |
| JSON | `Q.codigo` | `op.producto_corte.codigo` | clave | Aceptar una descripción de código por idProducto y corte. Señalar conflictos. | Código de negocio del producto. |
| JSON | `Q.producto` | `op.producto_corte.nombre` | text | Mantener el literal y sus cambios por corte. Evitar equivalencia automática con PRODUCTO_DEMO. | Etiqueta para BI. |
| JSON | `Q.tipo` | `op.cupo_producto.tipo_cupo → ref.tipo_cupo.codigo` | clave / FK | Modalidades cupo y meta. Catálogo propio de la línea. | Desglose del cupo. |
| JSON | `Q.asignado` | `op.cupo_producto.asignado` | bigint | Leer entero. La base analítica se restringe al mismo producto y unidad confirmada. | Denominador por producto. |
| JSON | `Q.consumido` | `op.cupo_producto.consumido` | bigint | Leer entero y conservar el original. | Numerador por producto. |
| JSON | `Q.disponible` | `op.cupo_producto.disponible` | bigint | Comparar con asignado menos consumido. Tres de 235 líneas discrepan. | Conciliación de detalle. |
| JSON | `Q.inicial` | `op.cupo_producto.inicial` | bigint | Conservar valor original. Inicial más ajuste coincide con asignado en este corte. | Explicar la asignación. |
| JSON | `Q.ajuste` | `op.cupo_producto.ajuste` | bigint con signo | Los 235 valores son cero. Permitir correcciones con signo y confirmar semántica. | Identifica cambios de asignación. |
| JSON | `Q.limita` | `op.cupo_producto.limita` | boolean | Conservar la bandera de la línea sin deducir el tipo del distribuidor. | Segmentación de reglas de cupo. |

### 2.5. Vehículos, conductores y asignaciones

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `D.vehiculos` | `op.asig_vehiculo` | array → filas | 208 asignaciones y 136 vehículos distintos. Conservar la relación N:M. | Grano de flota. |
| JSON | `V.idVehiculo` | `op.vehiculo.id_vehiculo · op.asig_vehiculo.id_vehiculo` | clave | Comprobar coherencia de placa y capacidad en repeticiones del mismo vehículo por corte. | Conteo distinto de vehículos. |
| JSON | `V.idDistribuidor` | `op.asig_vehiculo.id_cliente` | text → clave / FK | Comparar con RUC y resolver al idCliente del padre. | Titular observado de la asignación. |
| JSON | `V.placa` | `op.vehiculo_corte.placa` | clave | Texto privado. Preservar original y cotejar por ID. No publicar ni usar como clave primaria. | Identificación operativa. |
| JSON | `V.capacidadAprobada` | `op.vehiculo_corte.capacidad_aprobada` | numeric(18,4) NULL | Decimal con una posición observada. Confirmar unidad antes de agregar. | Capacidad por vehículo. |
| JSON | `V.propio` | `op.asig_vehiculo.propio` | boolean | Conservar en la asignación donde se observa. Confirmar a quién se refiere la titularidad. | Clasificación de flota. |
| JSON | `V.idConductor` | `op.asig_vehiculo.id_conductor` | clave / FK NULL | 132 informados, 76 nulos. Requerir adscripción del conductor al mismo titular y corte. | Dotación de las asignaciones. |
| JSON | `V.conductor` | `ing.lote.crudo · cotejo con op.conductor_corte.nombre` | text | Texto redundante. Los 76 blancos acompañan ID nulo. Cotejar con el nombre por ID cuando venga informado. | Detecta divergencia sin duplicar el maestro. |
| JSON | `D.conductores` | `op.asig_conductor` | array → filas | 327 adscripciones y 228 conductores distintos. El titular procede del detalle padre. | Grano de dotación. |
| JSON | `T.idConductor` | `op.conductor.id_conductor · op.asig_conductor.id_conductor` | clave | Conservar como texto. Cotejar repeticiones por ambiente. | Enlace a la flota. |
| JSON | `T.nombre` | `op.conductor_corte.nombre` | text | Acceso restringido. Preservar por corte y rechazar conflictos de un mismo identificador. | Identificación operativa. |
| JSON | `T.cedula` | `op.conductor_corte.cedula` | text NULL | Entre 228 personas distintas, 174 documentos tienen 10 dígitos y 54 tienen 13. Preservar literal. | Cotejo privado y validación del tipo. |

### 2.6. Estado de cuenta y desgloses

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| JSON | `D.estadoCuenta` | `op.cuenta` | objeto → 0..1 fila | 104 objetos. Heredar el instante de D.fechaCorte al consultar. | Separa cabecera y desglose financiero. |
| JSON | `E.idEstadoCuenta` | `op.cuenta.id_estado_cuenta` | clave | Conservar referencia opaca con el distribuidor y corte. | Identificación del estado recibido. |
| JSON | `E.idDistribuidor` | `op.cuenta.id_cliente` | text → clave / FK | Comparar con C.ruc antes de resolver el idCliente lógico. | Titular de la cuenta. |
| JSON | `E.saldoAdeudado` | `op.cuenta.saldo_adeudado` | numeric(18,2) | Leer decimal exacto. Confirmar moneda antes de sumar entre entidades. | Saldo puntual de cabecera. |
| JSON | `E.saldoFavor` | `op.cuenta.saldo_favor` | numeric(18,2) | Conservar separado del saldo adeudado. | Posición a favor. |
| JSON | `E.anticipos` | `op.cuenta.anticipos` | numeric(18,2) | Conservar el importe publicado sin inferir facturación. | Anticipos al corte. |
| JSON | `E.porBodega` | `op.cuenta_bodega` | array → filas | 75 desgloses en 104 cuentas, 41 arreglos vacíos. Admitir 73 desgloses con referencia válida. | Conciliación de cuentas. |
| JSON | `S.idBodega` | `op.cuenta_bodega.id_bodega` | clave / FK | Dos referencias no figuran entre las 134 bodegas. Conservar ambos desgloses en crudo y hallazgo. | Integridad de la cuenta por titular. |
| JSON | `S.nombre` | `ing.lote.crudo · cotejo con op.bodega_corte.nombre` | text | Cotejar por ID del mismo titular. No crear bodega a partir del nombre. | Detección de discrepancias. |
| JSON | `S.saldoAdeudado` | `op.cuenta_bodega.saldo_adeudado` | numeric(18,2) | Importe del desglose. Comparar con la cabecera solo si se confirma universo y moneda. | Análisis por bodega. |
| JSON | `S.facturasAbiertas` | `op.cuenta_bodega.facturas_abiertas` | integer | Conteo no negativo. Aplicar solo al desglose conciliado. | Carga de facturas pendientes. |

### 2.7. Elementos procedentes de los dos prototipos

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| v6.1 | PROVINCIA_GEO.shapeISO · shapeName | `ref.provincia.iso · ref.provincia.nombre` | clave · text | Usar la pareja (versión, ISO) como identificador del polígono. El diagrama nombra Loja (EC-L) y Zamora Chinchipe (EC-Z). | Filtro territorial reproducible. |
| v6.1 | PROVINCIA_GEO.shapeID · shapeGroup · shapeType · geometry | `ref.provincia.shape_id · grupo · tipo · geometria` | text · text · text · jsonb | Recuperar metadatos y geometría de la cartografía fuente previa validación. El SVG describe la geometría, pero no suministra los vértices geográficos. | Cruce provincial por versión. |
| v6.1 | LOCALIDAD_DEMO.province · city / PUNTO_COMERCIAL.province · city | `ref.canton [Propuesto], ampliación` | código · nombre · geometría | Validar código cantonal y límites antes de establecer FK. Un nombre de localidad del prototipo no acredita rango administrativo. | Recuperación del filtro cantonal. |
| v6.1 | PUNTO_COMERCIAL.id · kind · label · lat · lon / TIPO_PUNTO.kind | `cliente_final · punto_competidor [Propuesto], futuras fuentes` | clave · texto · coordenadas | Definir identidad y procedencia propias. Los 168 clientes, 48 distribuidores y 24 competidores eran simulados. | Capas comerciales verificables. |
| v6.1 | PUNTO_COMERCIAL.product · amount / PRODUCTO_DEMO / ACTIVIDAD_COMERCIAL / SERIES_DE_MUESTRA | `venta · venta_linea [Propuesto], futuras fuentes` | clave · date · numeric · unidad · moneda | Capturar documentos y transacciones reales. Mantener fuera de las ventas tanto el importe sintético como los cupos de la API. | Evolución de ventas con fuente trazable. |
| v6.1 | PERIODO_MUESTRA.period / PUNTO_COMERCIAL.period | `sin carga operativa · filtros de la interfaz` | integer de muestra | Los valores 30, 90 y 365 denotan antigüedad de muestra. El mes operativo procede exclusivamente de D.periodo. | Evita construir una tendencia artificial. |
| v6.1 | PUNTO_COMERCIAL.updated / ESTADO_GEOGRAFICO / LISTAS_DE_PUNTOS.reviewed / CALIDAD_GEOGRAFICA | `op.ubicacion_bodega.estado_par · ing.hallazgo · ing.revision` | clave · filas de auditoría | Recuperar la revisión como mecanismo. Generar estado a partir del par real y registrar decisiones con autor e instante. | Bandeja localizable y auditable. |
| v6.1 | SELECCION_ACTIVA / RESUMEN_PROVINCIAL / PRIORIDAD_TERRITORIAL | `bi.v_red_provincial · indicador_demanda [Propuesto]` | recuentos · razón futura | Derivar presencia por bodega. Habilitar ranking al confirmar universo, demanda y método. Mantener visibles los denominadores. | Presencia territorial y decisión fundamentada. |
| v6.1 | PERFIL_DEMO / ACCESO_VISTA / VISTA / SESION_DEMO / FILTRO_VISTA / CAPAS_MAPA / PREFERENCIAS | `capa de aplicación y política de acceso [Propuesto]` | configuración | Recuperar navegación y filtros como requisitos de UX. Identidad y privilegios requieren proveedor de acceso y autorización en servidor. | Acceso acorde con perfil y territorio. |
| v7 | CLIENTE_DISTRIBUIDOR · BODEGA | `op.distribuidor · op.bodega · tablas *_corte` | PK compuestas de claves e histórico | Conservar la separación por titular. Aislar ambientes y versiones de los atributos. | Evolución de la red. |
| v7 | CUPO_DISTRIBUIDOR · CUPO_BODEGA_PRODUCTO · PRODUCTO | `op.cupo_distribuidor · op.cupo_producto · op.producto_corte` | bigint · clave · date heredada | Conservar los dos granos. Resolver período en la observación del padre y compartir catálogo de productos por corte. | Cupos sin doble conteo. |
| v7 | VEHICULO · CONDUCTOR · DISTRIBUIDOR_VEHICULO · DISTRIBUIDOR_CONDUCTOR | `op.vehiculo_corte · op.conductor_corte · op.asig_vehiculo · op.asig_conductor` | PK/FK compuestas · boolean | Preservar N:M, poner propio en la adscripción y comprobar conductor en el mismo titular/corte. | Flota y personal compartidos. |
| v7 | ESTADO_CUENTA · ESTADO_CUENTA_BODEGA | `op.cuenta · op.cuenta_bodega` | numeric(18,2) · integer | Guardar cabecera y desgloses por corte. La fecha que v7 atribuye a la cuenta se hereda del detalle. | Permite comparar estados observados. |

### 2.8. Metadatos, transformaciones analíticas y fuentes pendientes

| Origen (JSON / v6.1 / v7 / Propuesto) | Campo origen / Ruta JSON | Tabla y campo destino (v8) | Tipo de dato | Regla de transformación o calidad | Aporte operativo / analítico |
| --- | --- | --- | --- | --- | --- |
| Propuesto | [Propuesto] Ambiente configurado, archivo original y reglas de extracción | `ing.fuente.fuente · ing.lote.corte · objeto_raw · hash_archivo · hash_contenido · version_reglas` | clave · bigint · text · SHA-256 hexadecimal | Alias por ambiente. Huella de bytes y huella canónica por ambiente. El mismo contenido y versión se procesan una sola vez. | Linaje, idempotencia y revisión. |
| Propuesto | [Propuesto] Recepción, ejecución, aprobación y sustitución | `ing.lote.recibido_en · estado / ing.ejecucion.ejecucion_id · inicio · fin · resultado` | timestamptz · clave · bigint | Registrar también repeticiones y fallos. Una revisión visible por ambiente y fecha de listado. | Bitácora y cortes comparables. |
| Propuesto | [Propuesto] Regla infringida, ruta, instante y decisión humana | `ing.hallazgo.ruta · regla · severidad · detectado_en / ing.revision.numero · estado · autor_ref · registrado_en · nota` | text · clave · timestamptz · integer | Una incidencia por ruta y regla en un corte. Las revisiones son anexables y restringidas. | Seguimiento de la calidad. |
| Propuesto | [Propuesto] Mapeo aprobado de valores literales | `ref.estado_cartera · ref.tipo_bodega · ref.tipo_cupo (codigo, etiqueta)` | clave · text | Mantener catálogos separados para las modalidades de bodega y de cupo aunque compartan literales. | Consistencia y extensibilidad. |
| Propuesto | [Propuesto] Edición, procedencia y CRS validados de los límites | `ref.cartografia.version_geo · procedencia · srid` | clave · text · integer | Fijar edición en la versión de la carga. Normalizar a EPSG:4326 para el cruce tras verificar el CRS de entrada. | Reproducir una clasificación territorial. |
| Propuesto | [Derivado] Par válido × límites de una versión | `bi.geo_bodega.estado_cruce · provincia · version_geo` | clave · FK compuesta | Una provincia si la coincidencia es única. Marcar fuera o ambigua en los otros cruces. Ausente o inválido carecen de cruce. | Presencia provincial con incertidumbre explícita. |
| Propuesto | [Derivado] Corte admitido, listado y detalles | `bi.v_cortes · bi.v_calidad_detalle` | timestamptz · conteos bigint | Seleccionar una revisión. Contar filas, RUC distintos y RUC con detalle por separado. | Cobertura 104/105 y dos respuestas 409. |
| Propuesto | [Derivado] Estado del cupo y utilización ponderada | `bi.v_cupo_distribuidor.calidad · bi.v_cupo_producto.conciliado · consulta de utilización` | clave · boolean · numeric | Contrastar disponible reportado con asignado − consumido. Dividir sumas del mismo producto/mes/corte con denominador positivo. | 98 cabeceras y 232 líneas conciliadas. |
| Propuesto | [Derivado] Estado, ubicación y provincia de bodega | `bi.v_red_provincial` | conteos bigint | Agrupar una vez por bodega y corte. Recalcular titulares distintos al cambiar de nivel. | Estado de red y calidad geográfica. |
| Propuesto | [Derivado] Dotación y desgloses válidos de cuenta | `bi.v_flota · bi.v_cartera` | bigint · numeric(18,2) | Contar enlaces y recursos distintos. Agregar primero hijos financieros por titular y corte. | Evita multiplicar saldos o vehículos. |
| Propuesto | [Propuesto] Despacho/telemetría con identificador de evento y autorización | `posicion_vehiculo · adscripcion_bodega_vehiculo, ampliación` | clave · timestamptz · numeric | Usar vehículo, tiempo y coordenadas de una fuente nueva. Incorporar adscripción con vigencia si se entrega. | Ubicación y logística de camiones. |
| Propuesto | [Propuesto] Demanda por territorio y período, con unidad y fuente | `indicador_demanda, ampliación` | clave · date · numeric | Definir población objetivo, cobertura, método y comparabilidad antes de estimar oportunidades. | Análisis de expansión. |

## 3. Checklist de validación con Loja Gas

| Pendiente de confirmación | Evidencia o decisión que permite cerrarlo |
| --- | --- |
| ☐ Identificadores y error 409 | Confirmar ámbito y estabilidad de `idCliente`, `idBodega`, `idProducto`, `idVehiculo` e `idConductor`. Explicar el RUC con dos razones sociales, qué `codigo` solicitar y cómo repetir ambas respuestas 409. |
| ☐ Tiempo y completitud | Acordar diferencias entre fecha del listado, fecha del detalle y mes de negocio, zona horaria de cierre, paginación, extracciones parciales, cursor/cambios y cómo se comunica una baja. |
| ☐ Cupos y producto | Documentar unidad por producto, presentaciones, relación entre cupo de cabecera y suma de líneas, signos permitidos y significado de `limita`, `inicial`, `ajuste`, `toleranciaRango` y `cupo/meta`. Resolver las dos cabeceras y tres líneas discrepantes. |
| ☐ Bodegas y cartografía | Confirmar sistema de referencia, orden, precisión y reglas para tres pares fuera de rango y 20 ausencias. Solicitar catálogo/capa oficial de provincia y cantón, con edición y autorización de uso. |
| ☐ Flota e identidad de conductores | Precisar la unidad de capacidad, la titularidad de `propio` y el significado de los 76 enlaces sin conductor. Solicitar tipo documental para los valores de 13 dígitos y aclarar si existen asignaciones de bodega, despachos o GPS en otra fuente. |
| ☐ Cuenta y moneda | Conciliar las dos bodegas desconocidas, acordar moneda y signo de los importes, si el desglose es exhaustivo y qué significa un arreglo vacío. Confirmar el alcance del conteo de facturas abiertas. |
| ☐ ARCH y estructuras vacías | Confirmar la autoridad y criterios de vigencia, la diferencia entre documento del titular y de la bodega, y la semántica de `cliente.tipo` y `documentacionVigente`. Solicitar ejemplo poblado de `departamentos` y contrato de sus campos. |
| ☐ Distribución y nuevos dominios | Acordar responsables, acceso a datos identificables y saldos, retención, unidades publicables y denominadores. Para nuevos módulos, validar origen y granularidad de ventas, clientes finales, competidores y demanda. |

**Criterio de conciliación de la primera entrega.** La carga de prueba conserva 106 apariciones de listado, 104 distribuidores con detalle, 134 bodegas, 235 líneas de cupo y 104 cabeceras de cuenta. El desglose financiero se reparte entre 73 hijos con FK válida y dos en revisión. Una decisión pendiente conserva su dato crudo y su procedencia, y limita el uso analítico correspondiente.

La verificación de cobertura encontró las **76 rutas terminales** con escalares o nulos y los **ocho arreglos** del JSON en la matriz. El contrato de tablas y las consultas se encuentran en la [propuesta técnica v8](01_Propuesta_tecnica_v8.md).

