# Desarrollo de Loja Gas con PostgreSQL y PostGIS

React consulta la API NestJS mediante el proxy de Vite. La API resuelve la identidad, los módulos y los territorios en PostgreSQL. El navegador no requiere claves de Odoo, acceso SQL ni secretos de firma.

## Preparación en un equipo nuevo

Usa Node.js 24 o posterior, npm y Docker Desktop. Abre PowerShell en la raíz del repositorio. Los siguientes comandos son para una instalación nueva. Conserva los archivos .env que ya hayas configurado.

```powershell
Set-Location services/api-analitica
npm.cmd ci
Copy-Item .env.example .env -ErrorAction Stop
node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env','utf8').replace(/^AUTH_DEV_SECRET=$/m,'AUTH_DEV_SECRET='+require('node:crypto').randomBytes(32).toString('hex')))"
Copy-Item ../loja-gas-api-consumer-service/.env.example ../loja-gas-api-consumer-service/.env -ErrorAction Stop
docker compose up -d --wait db
```

Compose carga el esquema, dos provincias y las cuentas locales al crear el volumen. Usa únicamente una base de desarrollo aislada. El Compose original publica PostgreSQL en 5433. Si el puerto está reservado, adapta el puerto publicado y DATABASE_URL. Usa HOST=127.0.0.1 en el .env de la API al ejecutar NestJS en el equipo local.

## Datos comerciales

Con una base local vacía se puede importar una vez el corte histórico de Odoo del 14 de diciembre de 2026 incluido en el repositorio. Este comando reutiliza la validación y carga de ProcesoSincronizacion. No contacta al ERP ni importa conductores o saldos. Desde services/api-analitica ejecuta lo siguiente.

```powershell
Set-Location ../loja-gas-api-consumer-service
npm.cmd ci
npm.cmd run build
node --env-file=../api-analitica/.env scripts/importar-corte.mjs
Set-Location ../api-analitica
```

Para datos en vivo usa la [sincronización de Odoo](../loja-gas-api-consumer-service/README.md) con credenciales autorizadas en el servidor. La fecha del panel es la última carga en PostgreSQL. Los indicadores por cantón requieren cargar límites cantonales y recalcular la asignación espacial. Las recomendaciones requieren registros del motor.

## Iniciar la API y la web

En services/api-analitica ejecuta `npm.cmd run build` y luego `node --env-file=.env dist/main.js`. En otra terminal, desde la raíz, inicia la web.

```powershell
Set-Location 'PROTOTIPO FRONTEND/web-gateway'
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abre http://127.0.0.1:5173. Vite reenvía /api/v1 a 127.0.0.1:8082. Para cambiar el puerto define API_LOCAL_PORT en .env.local de la web y PORT en .env de la API.

## Acceso y comprobación

En una tercera terminal, desde la raíz, genera un token de desarrollo para una sola cuenta y cópialo al portapapeles.

```powershell
Set-Location services/api-analitica
npm.cmd run -s token -- dev-analista | Set-Clipboard
```

Pega el token en el formulario y pulsa Ingresar. Las otras cuentas de desarrollo son dev-jefe (Zamora Chinchipe) y dev-admin (calidad y usuarios). La sesión queda en memoria y termina al recargar. En producción se requiere un emisor de identidad autorizado, HTTPS y un proxy para /api/v1. El formulario de JWT es para desarrollo.

Con ambos servidores activos, ejecuta `node scripts/verificar-web.mjs` desde services/api-analitica. La comprobación usa las tres cuentas iniciales, contrasta el resumen y los cupos con GET /territorial/warehouses, y comprueba restricciones de acceso, capas, recomendaciones, incidencias y exportación. El endpoint de bodegas requiere m2 y m3. Acepta periodo, provincia y canton. Los filtros de pantalla se aplican a los datos que el servidor ya autorizó.
