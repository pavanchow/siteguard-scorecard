FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
COPY frontend/package.json frontend/
COPY scanner/package.json scanner/
RUN npm ci --workspace frontend
COPY docs/reports/ docs/reports/
COPY frontend/ frontend/
RUN PUBLIC_TEAM_MODE=true ASTRO_TELEMETRY_DISABLED=1 npm run build:frontend

FROM node:24-alpine
WORKDIR /app
ENV HOST=0.0.0.0 DATA_DIR=/data
RUN mkdir /data && chown node:node /data
COPY --from=build /app/frontend/dist frontend/dist
COPY frontend/src/components/review.ts frontend/src/components/review.ts
COPY frontend/package.json frontend/package.json
COPY team/server.mjs team/server.mjs
USER node
EXPOSE 8080
CMD ["node","team/server.mjs"]
