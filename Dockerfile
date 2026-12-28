FROM node:22-slim AS builder

WORKDIR /app

# Build-time env vars. Vite inlines anything starting with VITE_ during the
# client bundle build, so these MUST be present when `npm run build` runs.
# In Coolify, tick "Available at Buildtime" on each of these variables so it is
# passed in as a build arg; a runtime-only variable is NOT seen by the build.
ARG VITE_CLERK_PUBLISHABLE_KEY
ENV VITE_CLERK_PUBLISHABLE_KEY=$VITE_CLERK_PUBLISHABLE_KEY
# Optional: browser error reporting. Leave unset to ship without it.
ARG VITE_SENTRY_DSN
ENV VITE_SENTRY_DSN=$VITE_SENTRY_DSN

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/shared ./shared
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder /app/start.sh ./start.sh
RUN chmod +x start.sh

ENV NODE_ENV=production
EXPOSE 5000

CMD ["./start.sh"]
