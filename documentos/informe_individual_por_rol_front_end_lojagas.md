# Informe Individual por Rol: Front-end

**Arquitectura de Software (DSOF_4069) | Proyecto Ascendere – Retos Empresariales**  
**Modelo 4+1 de Kruchten — Primer Bimestre | Sistema de Analítica Geográfica Comercial y Operativa (Lojagas)**

---

## 1. Datos generales

| Campo | Información |
| :--- | :--- |
| **Nombre del estudiante:** | `[Nombre completo del estudiante]` |
| **Paralelo:** | `[Paralelo]` |
| **Nombre del equipo / Proyecto:** | Lojagas — Sistema de Analítica Geográfica Comercial y Operativa (Integración con Odoo ERP) |
| **Rol desempeñado:** | Front-end (Ingeniería de la Capa de Presentación) |
| **Fecha de entrega:** | `[Fecha de entrega]` |

---

## 2. Descripción del rol

Durante el primer bimestre, mi rol como responsable de **Front-end** consistió en diseñar la **Capa de Presentación** del Sistema de Analítica Geográfica Comercial y Operativa para Lojagas. El reto del proyecto es mostrar y analizar datos de ventas, clientes y competencia (que vienen de Odoo ERP) sobre mapas interactivos, sin volver lento al sistema actual de la empresa y logrando que la interfaz sea fácil de entender para gerentes, jefes comerciales y analistas.

Mis responsabilidades principales fueron:
1. Elegir las tecnologías y organizar la estructura de la aplicación web en React.
2. Llevar las interfaces del diseño lógico (`RepresentacionCartografica` y `TableroAnalitico`) a componentes reutilizables.
3. Trabajar junto al rol de UX/UI (Prototipo v5) para mejorar la accesibilidad, el contraste y la navegación.
4. Aplicar buenas prácticas de calidad y seguridad en el navegador basadas en normas ISO (9241-210, 9241-110, 25010, 25019, WCAG 2.2) y OWASP.

---

## 3. Contribución individual

A continuación resumo mi aporte personal organizado según las vistas del **Modelo 4+1 de Philippe Kruchten** y las orientaciones del rol Front-end:

### 3.1. Organización de la Capa de Presentación y Componentes (Vista de Implementación y Vista Lógica)

* **Dónde actúo en el monorepositorio (`system-monorepo/`):** Mi trabajo principal está en la **Capa 1: Presentación (`clients/`)**, específicamente en la aplicación web `clients/web-gateway/` (SPA en React para mapas y tableros), manteniendo los mismos contratos de datos que usará la app móvil `clients/smartphone-app/` (React Native).
* **Relación con la Vista Lógica (Patrón BCE):** Convertí las dos clases de interfaz del diagrama de clases —`RepresentacionCartografica` (el mapa) y `TableroAnalitico` (los gráficos e indicadores)— en carpetas por módulo dentro de `clients/web-gateway/` (`overview`, `data-integration`, `commercial-analytics`, `map-viewer`, `territorial-intel`, `decision-support`, `iam-access` y `dynamic-filters`). Esto permite cargar solo la pantalla que el usuario necesita (*lazy loading*) y facilita el mantenimiento.
* **Tecnologías elegidas:** Definí un stack basado en **React.js**: **Mapbox GL JS + Deck.gl** para dibujar hasta 10.000 puntos en el mapa en menos de 2 segundos usando la tarjeta gráfica del equipo (WebGL y capas vectoriales MVT); **Recharts** para gráficos; **Zustand** para mantener los filtros sincronizados en toda la app; **TanStack React Query + Axios** para consumir APIs con caché; y **Tailwind CSS + Shadcn/ui** para componentes accesibles y adaptables a cualquier pantalla.

```text
system-monorepo/
├── clients/                                  # [CAPA 1: PRESENTACIÓN — Ámbito directo Front-end]
│   ├── web-gateway/                          # Cliente Web / SPA React (Mapas y Dashboards) <-- Rol principal
│   └── smartphone-app/                       # React Native (Móvil — contratos compartidos)
├── services/                                 # [CAPA 2: NEGOCIO Y ACCESO — Consumo vía HTTP/MVT]
│   ├── lightweight-proxy/                    # Proxy de entrada (On-Premise / Cloud)
│   ├── api-gateway/                          # Punto único de consumo: Auth, RBAC y filtro territorial
│   ├── identity-auth-service/                # Identity Server (SSO / SAML2 + LDAP/AD)
│   ├── territorial-intelligence-service/     # Cobertura, concentración y análisis competitivo
│   ├── spatial-analytics-gis-service/        # Motor GIS (densidad, áreas de influencia, capas)
│   ├── commercial-info-service/              # Ventas, clientes, distribuidores y tableros
│   ├── decision-support-service/             # Indicadores, expansión y posicionamiento
│   ├── geocoding-maps-service/               # Geocodificación y servicios de mapas/tiles
│   ├── ai-recommendation-engine/             # IA de análisis y recomendación
│   └── loja-gas-api-consumer-service/        # Consumo aislado de Odoo (sin acceso directo desde UI)
├── platform/development-tools/               # [CAPA 3] Mocks de API, linters y scripts dev
├── infrastructure/                           # [CAPA 4] cloud-config/ y container-runtime/ (Docker)
├── data/                                     # [CAPA 5] postgresql-spatial/ y analytical-stores/
├── shared/common-libs/                       # [CAPA 6] Contratos de datos, RBAC, LOPDP y logger
└── ci-cd/workflows/                          # [CAPA 7] Pipelines de pruebas, build y despliegue
```

### 3.2. Reutilización de Librerías, Consumo del Backend y Despliegue (Vista de Implementación y Despliegue)

* **Uso de librerías compartidas (Capas 3 y 6):** Desde `clients/web-gateway/` reutilizo el código común de `shared/common-libs/` (estructuras de datos, reglas de roles RBAC, protección de datos LOPDP y registro de errores) y las herramientas de `platform/development-tools/` (datos de prueba/mocks para avanzar sin esperar al backend y validadores de código).
* **Mejoras visuales junto a UX/UI:** Tomando la revisión del prototipo v5, corregí la paleta de colores para cumplir contraste WCAG 2.2 AA (`UX-03`), eliminé textos demasiado pequeños de 8–11 px (`UX-06`), aseguré botones cómodos para pantalla táctil (44 × 44 px) y unifiqué los tamaños de pantalla responsivos (360, 390, 768, 1024 y 1440 px; `UX-08`).
* **Cómo consume el Front-end al Backend (Vista de Despliegue):** La aplicación web nunca se conecta directo a los microservicios, ni a la base de datos (`data/postgresql-spatial/`), ni a Odoo. Todas las peticiones salen por HTTPS con el token de sesión hacia `services/lightweight-proxy/` y pasan por `services/api-gateway/`. Allí se valida el usuario con `identity-auth-service` (SSO / LDAP), se filtran los datos según su rol y zona, y se redirige al servicio que corresponda (`spatial-analytics-gis-service`, `territorial-intelligence-service`, `commercial-info-service`, `decision-support-service`, `geocoding-maps-service` o `ai-recommendation-engine`). Así se elimina la seguridad simulada del prototipo (`UX-02`) y se mantiene aislado a Odoo (`loja-gas-api-consumer-service`).

### 3.3. Escenarios de Uso e Interacción del Usuario (+1 Escenarios y Vista de Procesos)

* **Vistas según el perfil (+1 Escenarios):** Organicé los 18 casos de uso en vistas adaptadas a los seis perfiles del proyecto (*Gerencia*, *Jefatura Comercial*, *Analista BI/GIS*, *Operaciones*, *Administración* e *Invitado Demo*) y creé una tabla de equivalencias para corregir la diferencia de numeración entre el DAS v0.1 y el prototipo UX v5 (`UX-01`).
* **Flujo de filtros y estados de pantalla (Vista de Procesos):** Diseñé la barra de filtros dinámicos (CU-6.1: Provincia, Cantón, Tipo de entidad, Producto, Período y búsqueda) para que los filtros no se pierdan al cambiar de pestaña y respondan en menos de 500 ms (evitando consultas repetidas y cancelando peticiones anteriores). También definí mensajes claros de carga, error y datos vacíos, una tabla alternativa al mapa para usuarios de teclado (`T-03`) y el origen/fecha de los datos en cada capa.

---

## 4. Evidencias de la contribución

Los siguientes entregables elaborados en el primer bimestre respaldan mi aporte como Front-end:

| Evidencia / Artefacto | Vista 4+1 Asociada | Resumen del Aporte |
| :--- | :--- | :--- |
| **Especificación Front-end en React** (`SAD_Capa_Presentacion_React.docx`) | Vista de Implementación y Vista Lógica | Selección y justificación del stack (React, Mapbox, Deck.gl, Recharts, Zustand, React Query, Tailwind) y estructura base de componentes. |
| **Informe Técnico Front-end alineado a UX/UI v5** | +1 Escenarios, Vista Lógica y Vista de Procesos | Aplicación de normas ISO (9241-210, 9241-110, 25010, 25019, WCAG 2.2) y OWASP, plan de corrección de hallazgos (`UX-01` a `UX-08`) y pruebas (`T-01` a `T-10`). |
| **Manual de Arquitectura de Presentación y Diagramas** | Vista de Implementación y Vista de Despliegue | Estructura de carpetas del cliente, Diagrama de la Capa de Presentación, flujo de configuración/herramientas y guía de arranque para desarrolladores. |
| **Documentación para Wiki GitHub** (`.md`) | Vista Lógica y Vista de Datos | Diccionario de Clases (Sección 6.3, 18 clases en 4 capas) en Markdown y detalle de cómo el Front-end consume mapas (MVT) y métricas (JSON). |

---

## 5. Relación con el Documento de Arquitectura de Software (DAS)

Mi trabajo alimenta directamente las siguientes secciones del DAS de Lojagas:

| Sección del DAS | Aporte Incorporado desde el Rol Front-end |
| :--- | :--- |
| **Sección 4. Vista de Casos de Uso** | Mapeo de los 18 casos de uso a pantallas de React, tabla de equivalencias con el Prototipo UX v5 (`UX-01`) y vistas para los seis perfiles. |
| **Sección 6. Vista Lógica** | Detalle de las clases de interfaz (`RepresentacionCartografica` y `TableroAnalitico`) y formato final del Diccionario de Clases (6.3). |
| **Sección 7. Vista de Procesos** | Flujo de filtros dinámicos, caché de consultas con React Query, envío automático del token de sesión y manejo de estados de carga y error. |
| **Sección 8. Vista de Implementación** | Apartado **8.5 Arquitectura de la Capa de Presentación**, ubicación del cliente en `clients/web-gateway/`, uso de `shared/common-libs/` y consumo vía `lightweight-proxy` y `api-gateway`. |
| **Sección 11. Calidad y Sección 12. Seguridad** | Metas medibles de rendimiento y usabilidad (< 2 s para 10k puntos, < 500 ms filtros, ≥ 90% éxito en tareas), correcciones WCAG 2.2 AA y seguridad cliente OWASP / LOPDP. |

---

## 6. Reflexión breve

Trabajar como responsable de Front-end en Lojagas me dejó claro que la capa de presentación no es solo "hacer pantallas bonitas", sino una parte clave de la arquitectura que define si el sistema es rápido, accesible y seguro para quien lo usa. Coordinar con UX/UI, Arquitectura y Base de Datos me mostró que detalles como el contraste de colores, mantener los mismos códigos de casos de uso o validar permisos en el servidor evitan errores graves al pasar a producción.

Además, usar el Modelo 4+1 de Kruchten me ayudó a defender cada decisión técnica con argumentos concretos: por qué usar WebGL y mapas vectoriales (MVT) en lugar de gráficos estáticos, y por qué el cliente solo debe hablar con el `api-gateway` para no sobrecargar el Odoo de la empresa.

---

## 7. Anexos

> **Resumen técnico de apoyo para defensa (Tabla de Trazabilidad Front-end → Backend):** La siguiente matriz consolida el mapeo entre los módulos de `clients/web-gateway/`, los códigos de casos de uso reconciliados (UX v5 vs. DAS v0.1) y los servicios de `services/` consumidos exclusivamente a través de `lightweight-proxy` y `api-gateway`.

| Módulo React (`web-gateway`) | Módulo Prototipo UX v5 | Código DAS v0.1 | Formato | Servicio Backend (vía `api-gateway`) |
| :--- | :--- | :--- | :--- | :--- |
| `features/overview` | Visión general | Transversal | JSON + MVT | `commercial-info-service` / `spatial-analytics-gis-service` |
| `features/data-integration` | Módulo 1: Integración y calidad | Módulo 4 (CU-4.1–4.3) | JSON (Estado/Logs) | `loja-gas-api-consumer-service` (solo lectura de estado) / `geocoding-maps-service` |
| `features/commercial-analytics` | Módulo 2: Información comercial | Módulo 3 (CU-3.1–3.3) | JSON (OLAP) / CSV | `commercial-info-service` |
| `features/map-viewer` | Módulo 3: Analítica geoespacial | Módulo 2 (CU-2.1–2.3) | MVT (WebGL) + Tabla | `spatial-analytics-gis-service` / `geocoding-maps-service` |
| `features/territorial-intel` | Módulo 4: Inteligencia territorial | Módulo 1 (CU-1.1–1.3) | MVT (Heatmaps) | `territorial-intelligence-service` / `spatial-analytics-gis-service` |
| `features/decision-support` | Módulo 5: Toma de decisiones | Módulo 5 (CU-5.1–5.3) | JSON + MVT | `decision-support-service` / `ai-recommendation-engine` |
| `features/iam-access` | Módulo 6: Experiencia y acceso | Módulo 6 (CU-6.1–6.3) | SSO / SAML2 / Token | `identity-auth-service` / `api-gateway` (RBAC) |