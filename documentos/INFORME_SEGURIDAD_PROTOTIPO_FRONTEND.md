# Informe Técnico de Auditoría de Seguridad — Prototipo Front-end (`web-gateway`)

**Proyecto:** LOJAGAS — Sistema de Analítica Geográfica Comercial y Operativa (Integración con Odoo ERP)  
**Componente evaluado:** Capa de Presentación React (`PROTOTIPO FRONTEND/web-gateway/`) e insumos en `PROTOTIPO FRONTEND/`  
**Fecha de auditoría:** 17 de diciembre de 2026  
**Estado de remediación:** Hallazgos documentados en modo **solo lectura** (pendiente orden de modificación)

---

## 1. Alcance y Marcos de Referencia

### 1.1. Alcance evaluado
La revisión abarcó la totalidad del código fuente, scripts de ingesta, datos empaquetados, configuración de compilación y artefactos generados en `PROTOTIPO FRONTEND/web-gateway/`:
- Código fuente de la aplicación (`src/shared/`, `src/stores/`, `src/services/api/`, `src/components/`, `src/features/`).
- Datos e ingesta (`scripts/import-odoo-data.mjs`, `src/data/odooSnapshot.json`, `src/data/geography.json`, `PROTOTIPO FRONTEND/lojagas_datos_20261214_1810.xlsx` y `PROTOTIPO FRONTEND/lojagas_bodegas_20261214_1810.csv`).
- Configuración y empaquetado (`index.html`, `vite.config.ts`, `package.json`, `.env.example`, `.gitignore`, `dist/`).

> **Advertencia de alcance:** El artefacto evaluado es un **prototipo funcional con API Gateway simulado** (`mockGatewayAdapter.ts`), previo a la integración con `lightweight-proxy`, `api-gateway` e `identity-auth-service` productivos descritos en el Documento de Arquitectura de Software (SAD). Los hallazgos distinguen entre riesgos aceptables temporalmente en demo aislada y bloqueos obligatorios antes de cualquier despliegue o publicación en repositorio compartido.

### 1.2. Marcos de referencia aplicados
- **OWASP Web Application Security Top 10 (2021)** y **OWASP ASVS** (control de acceso, criptografía, configuración segura, componentes vulnerables).
- **LOPDP (Ley Orgánica de Protección de Datos Personales — Ecuador)** (minimización, confidencialidad y protección de datos personales/financieros).
- **ISO/IEC 27002:2022** (controles de acceso, gestión de secretos y separación de entornos).
- **Sección 12 del SAD** (autenticación JWT/OAuth2, RBAC, filtrado territorial y seguridad web OWASP).

---

## 2. Resumen Ejecutivo y Matriz de Hallazgos

Se identificaron **9 hallazgos de seguridad** (**1 Crítico**, **2 Altos**, **4 Medios** y **2 Bajos**) junto con **5 controles positivos** ya implementados en la aplicación.

| ID | Título | Severidad | Categoría OWASP / Norma | Ubicación principal | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Exposición de PII y datos financieros reales en el bundle del cliente | **Crítica** | A01 / A02 · LOPDP | `src/data/odooSnapshot.json`, `mockGatewayAdapter.ts` | Abierto |
| **SEC-02** | Autenticación, RBAC, JWT sin firma y *fail-open* a modo mock en cliente | **Alta** | A01 / A07 · ISO 27002 | `roles.ts`, `jwt.ts`, `gatewayClient.ts`, `useAuthStore.ts` | Abierto |
| **SEC-03** | Divulgación de dominios internos de staging Odoo y errores de red | **Alta** | A05 · Security Misconfiguration | `src/data/odooSnapshot.json`, `DataIntegrationPage.tsx` | Abierto |
| **SEC-04** | Ausencia de CSP/cabeceras HTTP y almacenamiento de tokens en Web Storage | **Media** | A05 / A03 · OWASP ASVS | `index.html`, `vite.config.ts`, `useAuthStore.ts`, `LoginPage.tsx` | Abierto |
| **SEC-05** | Exposición potencial de `VITE_MAPBOX_TOKEN` y peticiones a tiles externos sin `Referrer-Policy` | **Media** | A05 · Privacidad / Sec. 12 | `src/components/map/GeoMapViewer.tsx`, `.env.example` | Abierto |
| **SEC-06** | Dependencia de desarrollo `xlsx@0.18.5` con CVEs conocidos en ingesta Node.js | **Media** | A06 · Vulnerable Components | `package.json`, `scripts/import-odoo-data.mjs` | Abierto |
| **SEC-07** | Manejo incompleto de respuestas `HTTP 403` en ficha lateral de bodega | **Media** | A01 / UX de Seguridad | `src/components/map/WarehouseDrawer.tsx` | Abierto |
| **SEC-08** | Uso de API obsoleta `unescape()` y generación de IDs con `Math.random()` | **Baja** | Higiene · A02 | `src/shared/rbac/jwt.ts`, `useUiStore.ts`, `TerritorialIntelPage.tsx` | Abierto |
| **SEC-09** | Archivos fuente reales de Odoo (`.xlsx` y `.csv`) sin exclusión en `.gitignore` | **Baja** | LOPDP / Higiene de repo | `PROTOTIPO FRONTEND/*.xlsx`, `*.csv`, `.gitignore` | Abierto |

---

## 3. Detalle Técnico de Hallazgos

### SEC-01 — Exposición de PII y datos financieros reales en el bundle público del cliente
- **Severidad:** Crítica
- **Categoría:** OWASP A01:2021 (*Broken Access Control*), A02:2021 (*Cryptographic Failures*), LOPDP (Principios de confidencialidad y minimización)
- **Ubicación:**
  - `PROTOTIPO FRONTEND/web-gateway/src/data/odooSnapshot.json` (16.554 líneas)
  - `PROTOTIPO FRONTEND/web-gateway/src/services/api/mockGatewayAdapter.ts` (línea `2`: `import rawSnapshot from '@/data/odooSnapshot.json'`)
  - Bundle compilado verificado: `dist/assets/index-Dkr3ZLPO.js` (contiene RUCs reales como `1102292198001` y los arreglos completos de `drivers` y `accountStatuses`)
  - Archivos fuente en repositorio: `PROTOTIPO FRONTEND/lojagas_datos_20261214_1810.xlsx` y `PROTOTIPO FRONTEND/lojagas_bodegas_20261214_1810.csv`
- **Descripción técnica:** Aunque la capa de presentación aplica enmascaramiento LOPDP (`maskRuc`, `maskCedula`, `maskAccountForRole`) y filtrado por rol/territorio antes de entregar datos a los componentes React, el archivo `odooSnapshot.json` se importa estáticamente en el cliente. Esto incluye en el paquete JS descargado por el navegador: **104** distribuidores con RUCs y razones sociales, **327** registros de conductores (`nombre` y `cedula`) y **104** estados de cuenta (`saldoAdeudado`, `saldoFavor`, `anticipos`, `porBodega`).
- **Impacto:** Cualquier usuario —incluso con perfil *Invitado* o sin iniciar sesión— puede abrir las herramientas de desarrollo del navegador (*Sources / Network*) o inspeccionar el bundle `dist/` y extraer la totalidad de cédulas, RUCs y saldos financieros reales.
- **Remediación recomendada:**
  - *En prototipo:* Ejecutar un proceso de **anonimización/seudonimización** en `scripts/import-odoo-data.mjs` (o en un dataset separado para demo) reemplazando cédulas, nombres personales, RUCs y saldos reales por valores sintéticos consistentes cuando el destino sea un repositorio o demostración frontend.
  - *En producción:* Eliminar por completo `odooSnapshot.json` y `mockGatewayAdapter.ts` del build productivo (carga condicional solo en desarrollo o mediante backend mock externo), sirviendo datos filtrados exclusivamente desde `api-gateway`.

---

### SEC-02 — Autenticación, RBAC, JWT sin firma y *fail-open* a modo simulado en el cliente
- **Severidad:** Alta
- **Categoría:** OWASP A01:2021 (*Broken Access Control*), A07:2021 (*Identification and Authentication Failures*), ISO/IEC 27002:2022
- **Ubicación:**
  - `src/shared/rbac/roles.ts` (líneas `123`, `151`, `179`, `207`, `235`, `263`: `demoPassword: 'Lojagas2026!'`)
  - `src/features/iam-access/LoginPage.tsx` (línea `33`: contraseña precargada; línea `317`: credenciales en modal)
  - `src/services/api/mockGatewayAdapter.ts` (línea `242`: `if (!matchedRole || password.length < 4)`, línea `136-139`: `getRoleFromHeaders`, líneas `269-286`: `auth/sso` y `auth/demo`)
  - `src/shared/rbac/jwt.ts` (líneas `12-30`: `createSimulatedJwt` con firma literal `.sim_sig_gateway`)
  - `src/services/api/gatewayClient.ts` (línea `5`: `const USE_MOCK = import.meta.env.VITE_USE_MOCK_GATEWAY !== 'false'`; línea `22`: cabecera `X-User-Role`)
  - `src/stores/useAuthStore.ts` (líneas `109-124`: `switchRole`) y `src/stores/useRbacPolicyStore.ts` (líneas `36`, `61`: `sessionStorage`)
- **Descripción técnica:**
  1. **Credenciales embebidas y validación débil:** La contraseña `Lojagas2026!` queda incluida en el bundle (`dist/assets/LoginPage-*.js`), y `auth/login` en `mockGatewayAdapter.ts` valida únicamente que `password.length >= 4` (acepta cualquier clave de 4 o más caracteres).
  2. **Confianza en datos manipulables del cliente:** El adaptador lee la identidad directamente de la cabecera `X-User-Role` enviada por `gatewayClient.ts` y las políticas editables desde `useRbacPolicyStore` (`sessionStorage`), mientras `createSimulatedJwt()` genera un token no firmado (`sim_sig_gateway`).
  3. **Escalación local de privilegios:** `switchRole` y el selector rápido en `AppShell`/`AccessPage`/`LoginPage` permiten cambiar a `admin` en un clic si el modo simulado está activo.
  4. **Configuración *fail-open*:** En `gatewayClient.ts` línea `5`, el modo simulado está activo siempre que `VITE_USE_MOCK_GATEWAY` sea distinto de `'false'`. Si en un despliegue se omite esa variable de entorno, la aplicación arranca conectada al adaptador simulado en lugar de fallar de forma segura.
- **Impacto:** Si este comportamiento llegara por error a un entorno real, un atacante podría suplantar cualquier rol (incluido Administrador), omitir la autenticación real o editar sus permisos en `sessionStorage`.
- **Remediación recomendada:**
  - *En prototipo:* Invertir la bandera en `gatewayClient.ts` a *fail-closed* (`import.meta.env.VITE_USE_MOCK_GATEWAY === 'true'` solo cuando se active explícitamente en `.env` de desarrollo) y aislar los botones de acceso rápido demo y `switchRole` detrás de `import.meta.env.VITE_ENABLE_DEMO_AUTH === 'true'`.
  - *En producción:* Delegar 100 % de autenticación y emisión de JWT firmados (`RS256`/`ES256`) a `identity-auth-service`, eliminar la cabecera `X-User-Role` como fuente de verdad (el `api-gateway` debe derivar rol y alcance territorial únicamente del token verificado en servidor) y omitir `mockGatewayAdapter` en el bundle de producción mediante `import.meta.env.DEV`.

---

### SEC-03 — Divulgación de infraestructura interna (dominios de staging Odoo)
- **Severidad:** Alta
- **Categoría:** OWASP A05:2021 (*Security Misconfiguration*)
- **Ubicación:**
  - `src/data/odooSnapshot.json` (líneas `52-66`: `"lojagasv17-stg-41841930.dev.odoo.com"`, `"lojagasv17-stg-44006834.dev.odoo.com"`, `"No se pudo conectar: [Errno 11004] getaddrinfo failed"`)
  - Bundle compilado: `dist/assets/index-Dkr3ZLPO.js` (verificado presencia de `lojagasv17-stg`)
  - Renderizado en UI: `src/features/data-integration/DataIntegrationPage.tsx` (líneas `274-286`)
- **Descripción técnica:** Se exponen los nombres de host exactos de los servidores staging de Odoo ERP y mensajes de error de resolución DNS internos dentro del snapshot y en la tabla visible del módulo *Integración y calidad*.
- **Impacto:** Facilita la fase de reconocimiento (*reconnaissance*) para un atacante externo al revelar identificadores de instancias Odoo (`lojagasv17-stg-*`), versión inferida (`v17`) y topología de ambientes.
- **Remediación recomendada:**
  - Sustituir los hostnames reales por alias lógicos (`staging-odoo-01.internal`, `staging-odoo-02.internal`) y normalizar los mensajes técnicos de error antes de exponerlos al cliente web.

---

### SEC-04 — Ausencia de CSP / cabeceras HTTP de seguridad y almacenamiento de sesión en Web Storage
- **Severidad:** Media
- **Categoría:** OWASP A05:2021 (*Security Misconfiguration*), A03:2021 (*Injection / XSS impact*), OWASP ASVS V3 / V14
- **Ubicación:**
  - `PROTOTIPO FRONTEND/web-gateway/index.html` (líneas `1-13`)
  - `PROTOTIPO FRONTEND/web-gateway/vite.config.ts`
  - `src/stores/useAuthStore.ts` (líneas `11`, `42`: `sessionStorage` para `lojagas_session_v1`)
  - `src/features/iam-access/LoginPage.tsx` (líneas `28`, `61-63`: `localStorage` para `lojagas_remembered_user`)
- **Descripción técnica:** `index.html` no define una política `Content-Security-Policy` (CSP) ni `Referrer-Policy`, y el proyecto no incluye plantilla de cabeceras para el servidor web/proxy (`X-Frame-Options: DENY` / `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`). Asimismo, el token JWT de sesión se persiste en `sessionStorage`, accesible desde JavaScript en caso de XSS.
- **Impacto:** Ante una eventual vulnerabilidad XSS (propia o de una dependencia de terceros), un script inyectado podría leer el token de `sessionStorage` o el correo recordado en `localStorage`; adicionalmente, sin `frame-ancestors` / `X-Frame-Options`, la aplicación podría ser embebida en un `<iframe>` (*Clickjacking*).
- **Remediación recomendada:**
  - Añadir `<meta name="referrer" content="strict-origin-when-cross-origin" />` y una meta-CSP base en `index.html`, y configurar las cabeceras HTTP completas en `services/lightweight-proxy/` o servidor estático de producción.
  - En producción, migrar el almacenamiento de tokens de sesión desde `sessionStorage` hacia **cookies `HttpOnly; Secure; SameSite=Strict`** gestionadas por el `api-gateway`.

---

### SEC-05 — Exposición potencial de `VITE_MAPBOX_TOKEN` y peticiones a proveedores externos de mapas
- **Severidad:** Media
- **Categoría:** OWASP A05:2021 (*Security Misconfiguration*) y Privacidad
- **Ubicación:**
  - `src/components/map/GeoMapViewer.tsx` (líneas `83-95`: uso de `import.meta.env.VITE_MAPBOX_TOKEN`; líneas `116-123`: petición de teselas a `https://a.basemaps.cartocdn.com` y `https://b.basemaps.cartocdn.com`)
  - `.env.example` (línea `8`)
- **Descripción técnica:** Cualquier variable prefijada con `VITE_` se incrusta en texto plano en el código JavaScript entregado al navegador durante `vite build`. Si se configura un token privado de Mapbox sin restricciones de dominio, quedará expuesto públicamente. Adicionalmente, por defecto el cliente realiza peticiones de mapas base a dominios de CARTO sin una política de `Referrer-Policy` ni whitelist CSP explícita.
- **Impacto:** Uso no autorizado o agotamiento de cuota de la API key de Mapbox por terceros, y fuga de URLs/cabecera `Referer` hacia servidores cartográficos externos.
- **Remediación recomendada:**
  - En producción, enrutar las peticiones de mapas y geocodificación a través de `services/geocoding-maps-service` (vía `api-gateway`) sin exponer tokens en variables `VITE_*`, o aplicar restricción estricta por *URL/HTTP Referer* en la consola de Mapbox si se usa un token público.
  - Declarar explícitamente `img-src` / `connect-src` permitidos en la CSP para los tiles cartográficos autorizados.

---

### SEC-06 — Dependencia de desarrollo `xlsx@0.18.5` con vulnerabilidades públicas conocidas
- **Severidad:** Media
- **Categoría:** OWASP A06:2021 (*Vulnerable and Outdated Components*)
- **Ubicación:**
  - `PROTOTIPO FRONTEND/web-gateway/package.json` (línea `40`: `"xlsx": "^0.18.5"`)
  - `PROTOTIPO FRONTEND/web-gateway/scripts/import-odoo-data.mjs` (línea `7`: `const XLSX = require('xlsx');`)
- **Descripción técnica:** Al ejecutar `npm audit --offline` en modo sin red contra el caché local se reportó `0 vulnerabilities` (nota: sin conectividad al registro npm, la auditoría offline no consulta avisos remotos actualizados). No obstante, la versión `0.18.5` de SheetJS (`xlsx`) en el registro público de npm presenta vulnerabilidades conocidas de **Prototype Pollution** y **ReDoS** al procesar archivos `.xlsx` maliciosos. Al ser `devDependency` usada únicamente en el script local `import-data`, **no se empaqueta en `dist/`** ni se ejecuta en el navegador del usuario, pero sí supone riesgo en la estación de desarrollo o pipeline CI/CD si se ingieren libros Excel de origen no confiable.
- **Remediación recomendada:**
  - Reemplazar `xlsx@0.18.5` por una librería mantenida en npm (por ejemplo `exceljs` con validación estricta de entrada) o actualizar al tarball oficial mantenido de SheetJS (`cdn.sheetjs.com`), y ejecutar `npm audit` conectado a red en el pipeline CI/CD (`ci-cd/workflows/`).

---

### SEC-07 — Manejo incompleto de respuestas `HTTP 403` en `WarehouseDrawer`
- **Severidad:** Media
- **Categoría:** OWASP A01:2021 (*Broken Access Control*) / Resiliencia de interfaz
- **Ubicación:**
  - `src/components/map/WarehouseDrawer.tsx` (líneas `15`, `66-70`)
  - `src/services/api/endpoints.ts` (líneas `72-86`: `useWarehouseDetailQuery`)
- **Descripción técnica:** `mockGatewayAdapter.ts` ya rechaza con `HTTP 403` cuando un rol con restricción territorial (por ejemplo Jefatura Comercial) intenta consultar una bodega de otra provincia. Sin embargo, `WarehouseDrawer.tsx` solo desestructura `{ data, isLoading }` sin manejar `isError` / `error`: si ocurre un `403`, el panel lateral permanece sin mensaje explicativo de acceso denegado.
- **Impacto:** Fallo silencioso ante denegación de acceso o error de autorización en servidor (`api-gateway`), dificultando la trazabilidad y auditoría por parte del usuario y soporte.
- **Remediación recomendada:**
  - Desestructurar `isError` y `error` en `WarehouseDrawer.tsx` y renderizar un aviso explícito (`role="alert"`) indicando restricción territorial/permiso (`403`) o recurso no disponible, más un botón para cerrar la ficha.

---

### SEC-08 — Uso de API JS obsoleta (`unescape`) y `Math.random()` en utilidades de UI
- **Severidad:** Baja
- **Categoría:** Higiene de código / OWASP A02:2021
- **Ubicación:**
  - `src/shared/rbac/jwt.ts` (línea `6`: `btoa(unescape(encodeURIComponent(json)))`)
  - `src/stores/useUiStore.ts` (línea `68`: `Math.random().toString(36)`)
  - `src/features/territorial-intel/TerritorialIntelPage.tsx` (líneas `109-110`: desplazamiento aleatorio de pines manuales)
- **Descripción técnica:** `unescape()` es una función global obsoleta en el estándar ECMAScript. Por su parte, `Math.random()` se emplea únicamente para generar IDs temporales de notificaciones *toast* y un pequeño offset visual en coordenadas demo (no en funciones criptográficas ni tokens), aunque es buena práctica evitarlo en favor de APIs estándar.
- **Remediación recomendada:**
  - Sustituir `btoa(unescape(encodeURIComponent(json)))` por codificación UTF-8 moderna con `TextEncoder` (`Uint8Array` → Base64URL).
  - Usar `crypto.randomUUID()` para identificadores únicos en UI (`useUiStore.ts`) y coordenadas deterministas o ingresadas por el analista en `TerritorialIntelPage.tsx`.

---

### SEC-09 — Persistencia de extractos reales de Odoo (`.xlsx` y `.csv`) en el repositorio
- **Severidad:** Baja (Riesgo organizacional / LOPDP)
- **Categoría:** Protección de datos y gobernanza de repositorio
- **Ubicación:**
  - `PROTOTIPO FRONTEND/lojagas_datos_20261214_1810.xlsx`
  - `PROTOTIPO FRONTEND/lojagas_bodegas_20261214_1810.csv`
  - `PROTOTIPO FRONTEND/web-gateway/.gitignore`
- **Descripción técnica:** Los archivos fuente extraídos de Odoo que contienen RUCs, direcciones, códigos ARCH, cédulas de conductores y estados de cuenta están almacenados directamente en el árbol del proyecto sin exclusión en `.gitignore`.
- **Impacto:** Cualquier persona con acceso de lectura al repositorio (incluidos colaboradores externos o entornos académicos públicos) obtiene copia íntegra de los datos operativos y personales del corte del 14/12/2026.
- **Remediación recomendada:**
  - Excluir archivos `.xlsx` y `.csv` productivos en `.gitignore` (o mantenerlos únicamente en almacenamiento seguro cifrado) y conservar en el repositorio exclusivamente un juego de datos **anonimizado / sintético** para demostraciones y pruebas.

---

## 4. Controles de Seguridad Positivos Verificados

Durante la revisión se confirmó que el prototipo ya incorpora buenas prácticas relevantes:
1. **Mitigación de XSS basado en DOM:** No existen usos de `dangerouslySetInnerHTML`, `innerHTML`, `eval()` ni `new Function()` en ninguno de los archivos `.ts`/`.tsx` de `src/`.
2. **Protección contra CSV Injection:** La función `sanitizeCsvCell` en `src/shared/utils/format.ts` (líneas `48-57`) neutraliza prefijos peligrosos (`=`, `+`, `-`, `@`, `\t`, `\r`) anteponiendo `'` antes de generar la descarga CSV en `CommercialAnalyticsPage.tsx`.
3. **Logging controlado:** `src/shared/utils/logger.ts` (líneas `4-8`) solo emite logs en consola cuando `import.meta.env.DEV` es verdadero y no registra tokens ni contraseñas en texto plano.
4. **Control de variables de entorno locales:** `PROTOTIPO FRONTEND/web-gateway/.gitignore` excluye `.env`, `.env.local` y `.env.*.local`.
5. **Capa LOPDP y RBAC en adaptador:** Existe separación explícita de niveles `agregado / operativo / financiero` (`src/shared/lopdp/privacy.ts`), guardias de ruta (`RequireAuth`, `RequireModule`), verificación `HTTP 403` por módulo y territorio en `mockGatewayAdapter.ts`, y enmascaramiento de RUCs también en `errors` (HTTP 409).

---

## 5. Hoja de Ruta de Remediación Priorizada

| Prioridad | Acción recomendada | Ámbito | Hallazgos cubiertos |
| :---: | :--- | :--- | :--- |
| **P0** | Anonimizar/seudonimizar `odooSnapshot.json` (cédulas, RUCs, nombres de conductores, saldos y hostnames `lojagasv17-stg-*`) y retirar `.xlsx`/`.csv` reales del repositorio compartido. | Prototipo / Repo | **SEC-01**, **SEC-03**, **SEC-09** |
| **P0** | Cambiar `VITE_USE_MOCK_GATEWAY` a comportamiento *fail-closed* (`=== 'true'`), condicionar `mockGatewayAdapter` y demo-auth a flags explícitos de desarrollo/demo y no compilar datos/credenciales demo en builds de producción. | Prototipo / Pre-Prod | **SEC-02** |
| **P1** | Añadir `Referrer-Policy` y meta-CSP en `index.html`, configurar cabeceras HTTP (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `HSTS`) en proxy/gateway y manejar error `403` en `WarehouseDrawer.tsx`. | Prototipo / Infra | **SEC-04**, **SEC-05**, **SEC-07** |
| **P1** | En integración con backend real: autenticación OAuth2/SAML2 en `identity-auth-service`, JWT firmado en cookie `HttpOnly; Secure; SameSite=Strict`, derivación de rol/territorio en servidor (ignorar `X-User-Role` del cliente) y proxy de tiles/geocodificación en `geocoding-maps-service`. | Producción | **SEC-02**, **SEC-04**, **SEC-05** |
| **P2** | Reemplazar `xlsx@^0.18.5` por alternativa segura para ingesta, sustituir `unescape()` por `TextEncoder` en `jwt.ts` y `Math.random()` por `crypto.randomUUID()` en `useUiStore.ts`. | Mantenimiento / CI | **SEC-06**, **SEC-08** |

---

*Informe generado tras revisión estática y de artefactos compilados en modo de solo lectura. Ningún archivo de código fuente ni de datos fue modificado para estos hallazgos; se espera confirmación para ejecutar las correcciones.*
