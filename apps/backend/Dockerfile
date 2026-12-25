# syntax=docker/dockerfile:1.7
# Valo Sens Lab Stage 2 Backend (MOCK ONLY)
# Build from repository root:
#   docker build -f apps/backend/Dockerfile -t valo-sens-lab-backend .

FROM node:22-alpine AS builder
WORKDIR /app

COPY apps/backend/package.json ./package.json
COPY apps/backend/tsconfig.json ./tsconfig.json
COPY apps/backend/src ./src
COPY apps/backend/migrations ./migrations

RUN npm install --no-audit --no-fund && npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3001
ENV MOCK_MODE=true

COPY apps/backend/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/migrations ./migrations

USER node
EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3001) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]
