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
