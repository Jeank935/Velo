# ProcesoSincronizacion · imagen de producción (sin servidor HTTP)
FROM node:24-alpine AS compilacion
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=compilacion /app/package.json ./
COPY --from=compilacion /app/node_modules ./node_modules
COPY --from=compilacion /app/dist ./dist
USER node
# Programada según SYNC_CRON. Para una corrida inmediata: docker compose run --rm sincronizacion node dist/main.js --una-vez
CMD ["node", "dist/main.js"]
