<img width="1536" height="1024" alt="Símbolo abstracto de IA conectada" src="https://github.com/user-attachments/assets/0e8d16f7-d208-4147-8a06-0d5f643cca62" />

<h1 align="center">Ingeniería de software con inteligencia artificial</h1>
<p align="center">Un equipo multifuncional que conecta software, agentes y conocimiento con los procesos del negocio.</p>
<p align="center">
  <a href="#sobre-velocir">Sobre VelociR</a> ·
  <a href="#áreas-de-trabajo">Áreas de trabajo</a> ·
  <a href="#cómo-trabajamos">Cómo trabajamos</a> ·
  <a href="#proyecto-loja-gas">Proyecto Loja Gas</a> ·
  <a href="#recorrido-por-rol">Recorrido por rol</a> ·
  <a href="https://discord.gg/hUxqeHwhD">Consultas en Discord</a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/IA-Modelos_y_conocimiento-183C35?style=flat-square" alt="IA · Modelos y conocimiento">
  <img src="https://img.shields.io/badge/Agentes-Automatización-183C35?style=flat-square" alt="Agentes · Automatización">
  <img src="https://img.shields.io/badge/Software-Arquitectura_y_desarrollo-183C35?style=flat-square" alt="Software · Arquitectura y desarrollo">
</p>

## Sobre VelociR

Somos un equipo de desarrollo de software que integra arquitectura, backend, frontend, UX/UI, datos y ciberseguridad para construir productos digitales con inteligencia artificial.

Conectamos modelos, conocimiento y herramientas con los procesos de las organizaciones. Nuestro enfoque combina agentes especializados, integración de servicios y supervisión humana para crear soluciones que puedan evaluarse, mantenerse y evolucionar.

### Misión

Multiplicar la capacidad innovadora de las organizaciones mediante equipos de agentes especializados que ejecuten flujos de ingeniería de software con precisión, velocidad y capacidad de adaptación.

### Visión

Ser un referente en el desarrollo de software con agentes autónomos, convirtiendo la estrategia y la arquitectura en productos digitales que aporten valor al negocio.

## Áreas de trabajo

| Área | En qué nos enfocamos |
| --- | --- |
| Inteligencia artificial y agentes | Asistentes especializados, modelos de lenguaje y automatización mediante agentes con herramientas y límites de acción definidos. |
| Herramientas e integraciones | Conexión de servicios y fuentes de datos mediante APIs y MCP. Coordinación de flujos con permisos y supervisión. |
| Datos y conocimiento | Bases de datos, búsqueda semántica y consulta de documentos con RAG, cuidando la calidad de los datos y sus fuentes. |
| Arquitectura de software | Componentes con responsabilidades claras, integraciones documentadas y decisiones que consideran seguridad, rendimiento y mantenimiento. |
| Backend | Lógica de negocio, servicios e integraciones que conectan las operaciones con modelos, herramientas y datos. |
| Frontend y UX/UI | Interfaces para interactuar con asistentes, consultar información y supervisar tareas, con flujos que facilitan la revisión humana. |
| Ciberseguridad | Protección de datos y credenciales, evaluación de amenazas y control de acceso a las herramientas y acciones de los agentes. |
| Cloud y operación | Despliegue de aplicaciones y agentes, monitoreo de su funcionamiento y evaluación de latencia y costos. |

## Cómo trabajamos

**Un equipo integrado, con responsabilidad sobre el producto completo.**

- Conectamos el desarrollo con los procesos y objetivos del negocio.
- Definimos criterios de éxito y documentamos las decisiones de arquitectura.
- Validamos los procesos principales y evaluamos el funcionamiento de las soluciones.
- Incorporamos inteligencia artificial donde aporta valor y supervisión humana donde el impacto de las acciones lo requiere.

## Proyecto Loja Gas

Una jefatura comercial quiere saber en qué sectores conviene revisar la cobertura. Para responder, el proyecto relaciona la actividad comercial con el territorio que recorren los distribuidores. El recorrido indica por dónde se distribuye el gas. Confirmar una entrega a un hogar requeriría un registro específico de esa entrega.

### Qué contiene el repositorio

| Carpeta en `main` | Qué se puede revisar |
| --- | --- |
| [documentos/](https://github.com/Jeank935/Velo/tree/main/documentos) | Documento de Arquitectura de Software (DAS), informe de UX/UI e informe de identidad visual. |
| [diagramas/secuencia/](https://github.com/Jeank935/Velo/tree/main/diagramas/secuencia) | Diagramas de los seis módulos, agrupados de M1 a M6. Permiten seguir una operación desde que el usuario la solicita hasta que recibe el resultado. |
| [linajeDatos/](https://github.com/Jeank935/Velo/blob/main/linajeDatos/linaje.md) | Origen, transformación y uso de los datos que alimentan los indicadores y las capas del mapa. |
| [prototipo/](https://github.com/Jeank935/Velo/tree/main/prototipo) | Mapa de capacidades, propuesta de inicio de sesión y versiones del prototipo web. Para la demostración, descargar el HTML v5 y abrirlo en el navegador. |
| [assets/](https://github.com/Jeank935/Velo/tree/main/assets) | Recursos gráficos que identifican al equipo en GitHub. |

### Cómo se organizaría el código

El apartado 8.3 de la versión de trabajo del DAS propone un monorepo. La rama pública reúne los artefactos del primer bimestre. La siguiente distribución guía el desarrollo previsto.

| Ruta propuesta | Responsabilidad en la aplicación |
| --- | --- |
| `clients/` | Presentación. El cliente web reúne el mapa, los filtros y el tablero que utiliza la jefatura. |
| `services/` | Servicios de identidad, acceso, integración con Odoo, análisis geográfico y apoyo a decisiones. Aquí se sitúa también el motor de recomendaciones previsto. |
| `shared/common-libs/` | Contratos de datos, reglas comunes de autorización y registro de eventos que utilizan varios servicios. |
| `data/` | Esquemas geográficos en PostgreSQL/PostGIS y vistas analíticas para consultar indicadores por zona y período. |
| `platform/` | Herramientas de desarrollo y simulación de APIs para trabajar con datos de prueba. |
| `infrastructure/` | Configuración de entornos y contenedores para ejecutar los componentes. |
| `ci-cd/` | Flujos previstos para probar, construir y desplegar las versiones de la aplicación. |

### Relación con el modelo 4+1 de Kruchten

| Vista | Cómo se lee en el proyecto |
| --- | --- |
| **Implementación o desarrollo** | El capítulo 8 del DAS asigna responsabilidades a clientes, servicios, módulos compartidos y almacenamiento. Por ejemplo, una consulta de cobertura empieza en el visor, pasa por la API y utiliza un indicador preparado en la capa de datos. El prototipo permite recorrer la parte visible de esa consulta. |
| **Lógica** | El capítulo 6 describe las clases y sus relaciones. Se puede contrastar el significado de distribuidor, zona o venta con los datos que intervienen en un indicador. |
| **Procesos** | El capítulo 7 y los diagramas de secuencia permiten explicar qué componentes colaboran al sincronizar información o consultar una zona y en qué orden intervienen. |
| **Despliegue o física** | El capítulo 9 sitúa la ejecución de los componentes. La propuesta de infraestructura permite discutir dónde se aloja la API y desde qué servicio se establece la conexión con Odoo. |
| **Escenarios (+1)** | Los casos de uso del capítulo 4 enlazan las vistas con una tarea de negocio. Seleccionar una zona y consultar su cobertura permite pasar del objetivo de la jefatura al diagrama de secuencia, los componentes y la pantalla correspondiente. |

## Recorrido por rol

Para la exposición, seguimos una misma pregunta de principio a fin: **¿qué sectores de mi territorio conviene revisar según la actividad de distribución registrada?**

| Rol | Aporte a la organización del software | Qué mostrar y explicar |
| --- | --- | --- |
| **Arquitecto · Sergi Montaño** | Relaciona las capacidades del negocio con los componentes y delimita las dependencias entre presentación, servicios y datos. | Abrir el DAS en el capítulo 8 y seguir la consulta desde el visor hasta el servicio de análisis territorial. Indicar qué responsabilidad tiene cada componente. [Documentos de arquitectura](https://github.com/Jeank935/Velo/tree/main/documentos) |
| **UX/UI · Eric Toledo** | Define el recorrido de consulta y los criterios visuales para que la jefatura identifique la zona, interprete la leyenda y entienda el resultado. | Abrir el informe de identidad visual junto al prototipo. Elegir una zona y explicar cómo se reconoce la selección en la pantalla. [Informe de identidad visual](https://github.com/Jeank935/Velo/blob/main/documentos/LOJAGAS_Informe_Identidad_Visual_Design_System_v5.docx) |
| **Front-end · Steven Benavides** | Organiza la interacción entre filtros, mapa y tablero de la capa de presentación. El prototipo HTML permite observar el comportamiento previsto del cliente web. | Abrir el HTML v5, seleccionar un territorio y mostrar qué cambia en el mapa y en los indicadores. [Prototipo v5](https://github.com/Jeank935/Velo/blob/main/prototipo/LOJAGAS_Prototipo_v5.html) |
| **Back-end · Pedro Yepez** | Delimita el conector de Odoo y los servicios que preparan y entregan los resultados comerciales. Los contratos compartidos definen qué solicita y qué recibe cada consumidor. | Abrir la secuencia de integración y señalar quién inicia la lectura, qué componente recibe los registros y cuándo quedan disponibles para consulta. [Secuencia de integración con Odoo](https://github.com/Jeank935/Velo/blob/main/diagramas/secuencia/M4/C4.1.svg) |
| **Base de datos · Andy Veintimilla** | Define cómo pasan los registros de origen a las estructuras analíticas y qué relación permite agruparlos por territorio. | Abrir el informe de linaje y seguir un dato de distribución desde Odoo hasta el indicador. Explicar cómo influye un registro sin territorio válido en la interpretación de la cobertura. [Linaje de datos](https://github.com/Jeank935/Velo/blob/main/linajeDatos/linaje.md) |
| **Seguridad · Jean Cuenca** | Vincula el permiso territorial con la API y el manejo de credenciales con el conector de Odoo. Para el futuro asistente propone que una herramienta MCP consulte indicadores agregados con los permisos de la persona que hace la pregunta. | Abrir el caso de perfiles y contrastarlo con los controles del capítulo 12 del DAS de trabajo. Explicar qué comprobaría la API si una jefatura solicita información de otro cantón y por qué el asistente solo necesita el indicador autorizado. [Secuencia de perfiles](https://github.com/Jeank935/Velo/blob/main/diagramas/secuencia/M6/C6.3.svg) |

## Conversemos

¿Tienes una consulta sobre Velo o nuestra forma de trabajar? Puedes escribirnos en Discord.

<a href="https://discord.gg/hUxqeHwhD"><img src="https://img.shields.io/badge/Discord-Haznos_una_consulta-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Haznos una consulta en Discord"></a>

