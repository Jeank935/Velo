# Seguridad del proyecto Loja Gas

**Responsable del rol:** Jean Cuenca

## Aporte a la Vista de Implementación

Revisé cómo circula la información desde Odoo hasta el tablero y dónde se deben comprobar los permisos. El dato territorial de origen es el recorrido del distribuidor. Para comparar la actividad de distribución, el diseño propone presentar indicadores agrupados por zona y período.

| Componente | Control propuesto |
| --- | --- |
| [Conector de Odoo](../../services/loja-gas-api-consumer-service/) | Consultar los registros autorizados con una cuenta de solo lectura y mantener la credencial bajo control del conector. |
| [API](../../services/api-gateway/) | Comprobar el rol del usuario y el territorio asignado antes de entregar datos al mapa, al tablero o a una exportación. |
| [Motor de recomendaciones](../../services/ai-recommendation-engine/) | Consultar indicadores mediante una herramienta MCP de solo lectura. La API aplica los permisos de quien hace la pregunta. El modelo recibe el indicador agregado, el período y la fuente. |

La conexión mediante MCP queda pendiente de implementación. La prueba propuesta utiliza dos perfiles con territorios distintos. Si una jefatura consulta un cantón fuera de su asignación, el asistente y el tablero deben respetar el mismo límite y evitar que se devuelvan cifras de esa zona.

## Cifrado de la plataforma

Definí dos requisitos de cifrado según el momento en que se utiliza la información. El prototipo v6 ilustra la consulta y exportación con datos sintéticos. La verificación de estos requisitos corresponde al despliegue de la plataforma.

![Diagrama de cifrado. TLS 1.3 protege los canales navegador–API y conector–Odoo. AES-256 protege el volumen de PostgreSQL/PostGIS y los respaldos.](imagenes/cifrado-loja-gas.svg)

| Momento | Requisito | Por qué se eligió |
| --- | --- | --- |
| **En tránsito** | HTTPS con TLS 1.3 entre el navegador y la API, y entre el conector y Odoo. Si se despliega un servidor MCP remoto, sus comunicaciones también usarán HTTPS con TLS. | Protege la confidencialidad y la integridad de los datos durante el envío. [IETF, RFC 8446](https://www.rfc-editor.org/rfc/rfc8446.html) |
| **En reposo** | Volumen de PostgreSQL/PostGIS cifrado con AES-256 y respaldos cifrados con AES-256 antes de guardarse. La infraestructura administra las claves con acceso restringido. | El motor puede seguir usando sus índices espaciales para filtrar recorridos por zona. El cifrado se aplica en la capa de almacenamiento. [Opciones de cifrado de PostgreSQL](https://www.postgresql.org/docs/current/encryption-options.html) |

El control 8.24 de ISO/IEC 27002:2022 orienta el uso de la criptografía. Cuando los recorridos o registros permitan identificar a una persona natural, el artículo 37 de la LOPDP sustenta la adopción de medidas de seguridad adecuadas al riesgo. [ISO/IEC 27002](https://www.iso.org/standard/75652.html) · [LOPDP de Ecuador](https://www.gob.ec/sites/default/files/regulations/2022-08/Ley-Org%C3%A1nica-Protecci%C3%B3n-Datos-Personales.pdf)

### Trazabilidad en el DAS y pruebas de aceptación

| Apartado del DAS | Requisito que se debe reflejar | Comprobación prevista |
| --- | --- | --- |
| **11.2. Atributos de calidad** | Medir el mapa y los filtros con TLS y el cifrado de almacenamiento activos. | Ejecutar la carga definida en el DAS y verificar los objetivos de menos de 2 segundos para renderizar 10 000 puntos y menos de 500 milisegundos al cambiar los filtros. |
| **12.2. Seguridad de aplicaciones web** | Proteger los canales de comunicación y mantener la credencial de Odoo bajo control del conector. | Verificar que las conexiones establezcan TLS y que la credencial esté ausente del navegador, las respuestas de la API y los registros de diagnóstico. |


## Selección del visor para el análisis territorial

La matriz compara cuatro opciones para Loja y Zamora Chinchipe. Cada criterio se puntúa directamente hasta su máximo. Los puntos de los cinco criterios se suman para obtener el resultado sobre 100. Por ejemplo, 12/25 en análisis territorial aporta 12 puntos al total.

![Comparativa de visores para Loja Gas. MapLibre GL JS 87/100; Leaflet 80/100; MapLibre + MapTiler Cloud 76/100; SVG del prototipo 63/100.](imagenes/comparativa-mapas-loja-gas.png)

| Parámetro | Peso | Qué evalúa y por qué importa |
| --- | ---: | --- |
| **Seguridad y privacidad de los datos** («Privacidad» en la gráfica) | **30 %** | Cuánto control tiene Loja Gas sobre los datos que salen de la plataforma. Por ejemplo, si el visor puede cargar el mapa y sus recursos sin revelar recorridos ni zonas consultadas a un proveedor externo. Tiene el peso mayor porque la información comercial debe mantenerse bajo control de la empresa. |
| **Análisis territorial** | **25 %** | Qué tan bien el visor muestra y permite comparar límites, recorridos e indicadores por zona. Por ejemplo, una jefatura necesita distinguir los sectores con actividad registrada para decidir dónde revisar la cobertura. |
| **Escalabilidad** | **20 %** | Qué tan bien se adapta el diseño cuando crecen los puntos o las capas. Se valora poder enviar partes del mapa mediante teselas vectoriales MVT. Así cada consulta puede trabajar con menos datos a la vez. |
| **Facilidad de implementación** | **15 %** | Cuánto trabajo requiere poner en marcha el visor e integrarlo con la API. Se consideran la configuración, los formatos y los componentes necesarios. Una opción sencilla permite entregar antes el primer visor de dos provincias. |
| **Operación** | **10 %** | Qué trabajo queda después de publicar la plataforma. Incluye actualizar la cartografía, aplicar parches y gestionar la disponibilidad del mapa. Las capas propias dan control sobre su publicación y el equipo asume su mantenimiento. |

### Puntajes de diseño

Los puntos son una estimación de diseño para el alcance de Loja Gas. El criterio de privacidad evalúa el control sobre el alojamiento y el envío de datos a terceros. Para aprobar cualquier visor se deberá verificar que la API respete los permisos por rol y territorio.

| Alternativa | Privacidad /30 | Análisis /25 | Escala /20 | Implementación /15 | Operación /10 | Total /100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **MapLibre GL JS con capas propias y PostGIS** | 30 | 23 | 18 | 9 | 7 | **87** |
| Leaflet con GeoJSON propio y PostGIS | 30 | 19 | 12 | 12 | 7 | 80 |
| MapLibre con mapa base de MapTiler Cloud y PostGIS | 18 | 23 | 18 | 11 | 6 | 76 |
| SVG del prototipo | 30 | 12 | 6 | 10 | 5 | 63 |

- **MapLibre con capas propias.** Recibe 23/25 en análisis y 18/20 en escala porque admite varias capas y teselas MVT. La preparación y el mantenimiento de esas capas requieren trabajo del equipo.
- **Leaflet.** Recibe 12/15 en implementación porque GeoJSON simplifica el arranque. La configuración evaluada recibe 12/20 en escala, pues a medida que crece el volumen hay que simplificar o dividir las capas que descarga el navegador.
- **MapLibre con MapTiler Cloud.** El visor conserva los mismos puntos en análisis y escala. El fondo listo para usar mejora la implementación, mientras que el servicio externo reduce el control sobre las solicitudes cartográficas.
- **SVG del prototipo.** Recibe 30/30 en privacidad porque la cartografía regional se carga localmente. Recibe 12/25 en análisis y 6/20 en escala porque el prototipo cubre una vista regional con datos sintéticos y requeriría trabajo propio para ampliar las capas y cargar los datos por partes. El HTML ya existe, pero la integración con la API y el mantenimiento del visor también requieren trabajo.

**Primera opción a probar.** MapLibre con capas propias obtiene el mayor puntaje por su compatibilidad con las teselas vectoriales previstas en el DAS, su capacidad de representar varias capas y el control sobre su alojamiento. Leaflet ofrece una alternativa más sencilla para una primera entrega con límites y pocos indicadores en GeoJSON. [MapLibre](https://maplibre.org/maplibre-style-spec/sources/) · [PostGIS y MVT](https://postgis.net/docs/ST_AsMVT.html) · [Leaflet y GeoJSON](https://leafletjs.com/examples/geojson/)

**Pruebas antes de confirmar la elección.** Los objetivos del DAS son renderizar 10 000 puntos en menos de 2 segundos y actualizar los filtros en menos de 500 ms con el cifrado habilitado. Para las capas propias se verificará que el visor haga cero solicitudes a proveedores cartográficos externos. Con dos perfiles de territorios distintos se comprobará que el mapa, las teselas y el CSV solo incluyan datos autorizados.


## Referencias ISO del DAS

| Norma | Por qué la usamos |
| --- | --- |
| [ISO/IEC/IEEE 42010:2022](https://www.iso.org/standard/74393.html) | Orienta la descripción de arquitectura. Nos ayuda a relacionar los casos de uso con el componente que aplica cada control. |
| [ISO/IEC 27001:2022](https://www.iso.org/standard/27001) | Orienta la gestión de riesgos como la exposición de la credencial de Odoo o el acceso a información comercial fuera del territorio autorizado. |
| [ISO/IEC 27002:2022](https://www.iso.org/standard/75652.html) | Guía la selección de controles, entre ellos los permisos por rol y territorio, la custodia de credenciales y el registro de exportaciones. |
| [ISO/IEC 27034-1:2011](https://www.iso.org/standard/44378.html) | Orienta la incorporación de controles de seguridad al desarrollo. Cada control debe quedar asociado a un componente y a una forma de verificarlo. |
| [ISO/IEC 25010:2023](https://www.iso.org/standard/78176.html) | Ayuda a formular criterios de calidad verificables, como comprobar que mapa, tablero y exportación respetan la misma restricción territorial. |
| [ISO/IEC 26131:2024](https://www.iso.org/standard/89056.html) | Describe OpenID Connect, propuesto para comprobar la identidad de quien inicia sesión. La API toma esa identidad como base para verificar sus permisos. |

## Protección de datos personales en Ecuador

La **LOPDP** aplica al tratamiento de datos que identifican o permiten identificar a una persona natural. Un recorrido vinculado a un distribuidor identificable, o un cruce de registros capaz de identificar a un cliente, puede entrar en ese alcance. [Texto oficial de la LOPDP](https://www.gob.ec/sites/default/files/regulations/2022-08/Ley-Org%C3%A1nica-Protecci%C3%B3n-Datos-Personales.pdf)

- **Artículo 4.** Permite determinar si el dato identifica o hace identificable a una persona.
- **Artículos 7 y 10.** Sustentan documentar la base que legitima el tratamiento y limitar los datos a una finalidad definida y al detalle necesario.
- **Artículos 37 y 39.** Sustentan las medidas de seguridad y la privacidad desde el diseño y por defecto. En el proyecto, esto se refleja en mostrar indicadores agregados por zona y controlar el acceso a información detallada.

## Evidencias

- [Documento de Arquitectura de Software](../SAD_Sistema_Analitica_Geografica.docx). Vista de Implementación y capítulo de Seguridad.
- [Auditoría de seguridad de los casos de uso](../Auditoria_Seguridad_Casos_de_Uso_2026-10-28.md). Hallazgos y controles documentados.
- [Secuencia de perfiles de usuario](../../diagramas/secuencia/M6/C6.3.svg). Referencia para el acceso según perfil.
- [Prototipo v6 regional](https://github.com/Jeank935/Velo/blob/50b01951e4ceeaeaaba4655021fc4b18596046a4/prototipo/LOJAGAS_Prototipo_v6_Loja_Zamora.html). Escenario de consulta en Loja y Zamora Chinchipe y exportación CSV con datos sintéticos.
