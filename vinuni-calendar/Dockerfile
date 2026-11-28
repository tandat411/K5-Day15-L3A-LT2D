FROM node:24-alpine AS base
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app \
    && mkdir -p /app/uploads \
    && chown app:app /app /app/uploads

FROM base AS deps
COPY --chown=app:app package.json package-lock.json ./
USER app
RUN npm ci --no-audit --no-fund && npm cache clean --force

FROM deps AS development
ENV NODE_ENV=development
USER app
EXPOSE 3000
CMD ["npm", "run", "dev"]

FROM deps AS builder
ENV NODE_ENV=production
ENV DATABASE_URL=postgresql://vinuni:vinuni_local@localhost:5432/vinuni
COPY --chown=app:app . .
RUN npm run build

FROM base AS runner
ENV NODE_ENV=production
COPY --from=builder --chown=app:app /app/public ./public
COPY --from=builder --chown=app:app /app/.next/standalone ./
COPY --from=builder --chown=app:app /app/.next/static ./.next/static
COPY --from=builder --chown=app:app /app/prisma ./prisma
USER app
EXPOSE 3000
CMD ["node", "server.js"]
