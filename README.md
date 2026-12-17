<img width="1536" height="1024" alt="Símbolo abstracto de IA conectada" src="https://github.com/user-attachments/assets/0e8d16f7-d208-4147-8a06-0d5f643cca62" />

<h1 align="center">Ingeniería de software con inteligencia artificial</h1>
<p align="center">Un equipo multifuncional que conecta software, agentes y conocimiento con los procesos del negocio.</p>
<p align="center">
  <a href="#sobre-velocir">Sobre VelociR</a> ·
  <a href="#áreas-de-trabajo">Áreas de trabajo</a> ·
  <a href="#cómo-trabajamos">Cómo trabajamos</a> ·
  <a href="#proyecto-loja-gas">Proyecto Loja Gas</a> ·
  <a href="#aportes-por-rol">Aportes por rol</a> ·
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
| [documentos/](documentos) | Documento de Arquitectura de Software (DAS), informe de UX/UI e informe de identidad visual. |
| [diagramas/secuencia/](diagramas/secuencia) | Diagramas de los seis módulos, agrupados de M1 a M6. Permiten seguir una operación desde que el usuario la solicita hasta que recibe el resultado. |
| [linajeDatos/](linajeDatos/linaje.md) | Origen, transformación y uso de los datos que alimentan los indicadores y las capas del mapa. |
| [prototipo/](prototipo) | Prototipo web v6 con mapa regional, versiones anteriores, mapa de capacidades y propuesta de inicio de sesión. |
| [assets/](assets) | Recursos gráficos que identifican al equipo en GitHub. |

### Monorepo y Vista de Implementación

Un monorepo es un único repositorio Git donde el equipo mantiene varias partes de un producto. En Loja Gas, la aplicación web, el conector con Odoo y las consultas geográficas tendrían sus propias carpetas, pero compartirían el historial de cambios. Si el equipo añade el período de consulta a un indicador, podría revisar en un mismo cambio la definición del dato, la respuesta de la API y la etiqueta que aparece en el tablero. Cada servicio conservaría su propia responsabilidad y podría desplegarse por separado.

La raíz del repositorio aplica el árbol del apartado 8.3 del DAS. El [prototipo v6 con mapa de Loja y Zamora Chinchipe](prototipo/LOJAGAS_Prototipo_v6_Loja_Zamora.html) está en la carpeta de prototipos. Las carpetas de desarrollo, incluido el futuro cliente web, documentan las responsabilidades de los componentes previstos.

```text
Velo/
├── assets/                                  # Identidad visual
├── diagramas/                               # Diagramas de secuencia
├── documentos/                              # DAS e informes
├── linajeDatos/                              # Linaje de datos
├── prototipo/                                # Prototipo final, versiones anteriores y artefactos de diseño
├── clients/                                  # [CAPA 1: PRESENTACIÓN]
│   ├── smartphone-app/                       # React Native (Móvil)
│   └── web-gateway/                          # Cliente Web / SPA (Mapas y Dashboards)
├── services/                                 # [CAPA 2: NEGOCIO Y ACCESO]
│   ├── lightweight-proxy/                    # Proxy de entrada (On-Premise / Cloud)
│   ├── identity-auth-service/                # Identity Server (SSO / SAML2 + LDAP/AD)
│   ├── api-gateway/                          # Enrutamiento, Auth, RBAC y filtro territorial
│   ├── territorial-intelligence-service/     # Cobertura, concentración y análisis competitivo
│   ├── spatial-analytics-gis-service/        # Motor GIS (densidad, cobertura, áreas, capas)
│   ├── commercial-info-service/              # Ventas, clientes, distribuidores y tableros
│   ├── decision-support-service/             # Indicadores, expansión y posicionamiento
│   ├── loja-gas-api-consumer-service/       # Consumo de API de Loja Gas (datos de Odoo)
│   ├── geocoding-maps-service/               # Geocodificación y servicios de mapas/tiles
│   └── ai-recommendation-engine/             # IA de análisis y recomendación
├── platform/                                 # [CAPA 3: PLATAFORMA]
│   └── development-tools/                    # Scripts, mocks de API, linters y utilidades dev
├── infrastructure/                           # [CAPA 4: INFRAESTRUCTURA]
│   ├── cloud-config/                         # Configuraciones de entorno y red
│   └── container-runtime/                    # Dockerfiles, compose y manifiestos de runtime
├── data/                                     # [CAPA 5: DATOS]
│   ├── postgresql-spatial/                   # Esquemas, migraciones e índices espaciales
│   └── analytical-stores/                    # Vistas/tablas analíticas, límites y auditoría
├── shared/                                   # [CAPA 6: MÓDULOS COMPARTIDOS]
│   └── common-libs/                          # Contratos de datos, RBAC, LOPDP y logger
├── ci-cd/                                    # [CAPA 7: DEVOPS]
│   └── workflows/                            # Pipelines de pruebas, build y despliegue
└── README.md
```

### Cómo colaboran los componentes

El diseño contempla dos momentos. Durante la sincronización, el conector de Loja Gas lee de Odoo los registros autorizados. La capa de datos los relaciona con el territorio y prepara los indicadores por zona y período. Cuando una jefatura consulta la cobertura, el cliente web envía esos filtros a la API. La API comprueba los permisos del usuario y el servicio territorial consulta el indicador preparado. Esta separación evita que cada cambio de filtro en el mapa origine una nueva consulta al sistema transaccional.

Para el asistente de recomendaciones se propone el mismo límite territorial. Una herramienta de lectura mediante MCP solicitaría al servicio de apoyo a decisiones los indicadores que la persona puede consultar. La credencial de Odoo se mantendría en el conector. Si faltan recorridos en un período, la recomendación debe identificar esa limitación antes de sugerir una revisión en campo.

### Relación con el modelo 4+1 de Kruchten

| Vista | Cómo se lee en el proyecto |
| --- | --- |
| **Implementación o desarrollo** | El capítulo 8 del DAS asigna responsabilidades a clientes, servicios, módulos compartidos y almacenamiento. Por ejemplo, una consulta de cobertura empieza en el visor, pasa por la API y utiliza un indicador preparado en la capa de datos. El prototipo permite recorrer la parte visible de esa consulta. |
| **Lógica** | El capítulo 6 describe las clases y sus relaciones. Se puede contrastar el significado de distribuidor, zona o venta con los datos que intervienen en un indicador. |
| **Procesos** | El capítulo 7 y los diagramas de secuencia permiten explicar qué componentes colaboran al sincronizar información o consultar una zona y en qué orden intervienen. |
| **Despliegue o física** | El capítulo 9 sitúa la ejecución de los componentes. La propuesta de infraestructura permite discutir dónde se aloja la API y desde qué servicio se establece la conexión con Odoo. |
| **Escenarios (+1)** | Los casos de uso del capítulo 4 enlazan las vistas con una tarea de negocio. Seleccionar una zona y consultar su cobertura permite pasar del objetivo de la jefatura al diagrama de secuencia, los componentes y la pantalla correspondiente. |

## Aportes por rol

Los seis roles contribuyen a una misma consulta de cobertura. La columna de documentación vincula cada responsabilidad con un artefacto del proyecto.

| Rol | Aporte a la organización del software | Documentación |
| --- | --- | --- |
| **Arquitecto · Sergi Montaño** | Relaciona las capacidades del negocio con los componentes y delimita las dependencias entre presentación, servicios y datos. | [Documentos de arquitectura](documentos) |
| **UX/UI · EricK Toledo** | Define el recorrido de consulta y los criterios visuales para que la jefatura identifique la zona, interprete la leyenda y entienda el resultado. | [Informe UX/UI v6](prototipo/UX-UI/README%20LOJAGAS%20UX_UI_v6.md) |
| **Front-end · Steven Benavides** | Organiza la interacción entre filtros, mapa y tablero de la capa de presentación. El prototipo HTML permite observar el comportamiento previsto del cliente web. | [Prototipo v6 regional](prototipo/Frontend/Inf_Prototipo.md) |
| **Back-end · Pedro Yepez** | Delimita el conector de Odoo y los servicios que preparan y entregan los resultados comerciales. Los contratos compartidos definen qué solicita y qué recibe cada consumidor. | [Secuencia de integración con Odoo](diagramas/secuencia/M4/C4.1.svg) |
| **Base de datos · Andy Veintimilla** | Define cómo pasan los registros de origen a las estructuras analíticas y qué relación permite agruparlos por territorio. | [Linaje de datos](linajeDatos/linaje.md) |
| **Seguridad · Jean Cuenca** | Vincula el permiso territorial con la API y el manejo de credenciales con el conector de Odoo. Para el futuro asistente propone que una herramienta MCP consulte indicadores agregados con los permisos de la persona que hace la pregunta. | [README de Seguridad](documentos/seguridad/) · [Secuencia de perfiles](diagramas/secuencia/M6/C6.3.svg) |

## Conversemos

¿Tienes una consulta sobre Velo o nuestra forma de trabajar? Puedes escribirnos en Discord.

<a href="https://discord.gg/hUxqeHwhD"><img src="https://img.shields.io/badge/Discord-Haznos_una_consulta-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Haznos una consulta en Discord"></a>

## Diagrama de Despliegue

El nodo Application Server agrupa los tres microservicios de la vista de componentes. `ApiAnalitica` contiene el gateway, los servicios de consulta y el repositorio analítico. `ProcesoSincronizacion` consulta `ApiLojaGas` sobre Odoo y carga los datos. `MotorRecomendacion` consulta la base analítica para calcular recomendaciones por zona. Los tres usan `BaseDatosAnalitica` en PostgreSQL con PostGIS.

En el despliegue, cada contenedor es un entorno de ejecución y su imagen Docker es un artefacto. Las líneas muestran caminos de comunicación entre entornos y los enganches circulares identifican las interfaces lógicas asociadas. La segunda pestaña conserva la vista de componentes de referencia con sus conectores de ensamblaje. [Especificación UML 2.5.1](https://www.omg.org/spec/UML/2.5.1/)

![Diagrama UML de despliegue propuesto para Loja Gas](diagramas/despliegue/loja-gas.svg)

[Archivo editable en draw.io](diagramas/despliegue/loja-gas.drawio)

## SonarQube y Discord

El [flujo de GitHub Actions](.github/workflows/sonarqube.yml) ejecuta el análisis de SonarQube y espera el resultado del Quality Gate. En `main`, envía a Discord el resultado y un enlace a la ejecución. También avisa si el análisis o la comprobación del Quality Gate falla.

Para habilitar los avisos, crea un webhook en el canal de Discord del equipo y guarda su URL en **Settings → Secrets and variables → Actions** de GitHub con el nombre `DISCORD_WEBHOOK_URL`. Después puedes ejecutar el flujo de SonarQube manualmente desde `main`. El envío usa ese secreto y los fallos de Discord se registran por separado del resultado del análisis.

## SonarQube y notificaciones en Discord

GitHub Actions ejecuta el análisis de SonarQube en cada push a `main`, al abrir o actualizar un pull request, y cuando se inicia el flujo manualmente desde la pestaña **Actions**.

El flujo espera el resultado del **Quality Gate**, que evalúa el código según los criterios de calidad y seguridad configurados en SonarQube. Si el análisis falla o el Quality Gate se rechaza, GitHub Actions marca la ejecución como fallida. La acción de SonarQube está fijada al SHA completo de un commit para mantener una versión reproducible del análisis.

En `main`, GitHub Actions envía al canal `#devops-sonarqube` un aviso con el resultado y un enlace a la ejecución. Así, el equipo puede consultar los registros directamente desde Discord. Si el envío del aviso falla, el resultado del análisis se conserva y el fallo de la notificación queda registrado por separado.

### Configuración

El flujo se define en [`.github/workflows/sonarqube.yml`](.github/workflows/sonarqube.yml) y utiliza dos secretos de GitHub Actions.

| Secreto | Función |
|---|---|
| `SONAR_TOKEN` | Autentica el análisis en SonarQube. |
| `DISCORD_WEBHOOK_URL` | Permite enviar avisos al canal de Discord del equipo. |

Los valores se guardan en **Settings → Secrets and variables → Actions** del repositorio.
