FROM node:20-alpine AS base

WORKDIR /app

# Install build dependencies for native modules (canvas)
RUN apk update && apk add --no-cache \
    build-base \
    python3 \
    pkgconfig \
    pixman-dev \
    cairo-dev \
    pango-dev \
    libjpeg-turbo-dev \
    giflib-dev \
    librsvg-dev \
    openssl-dev \
    openssl \
    libc6-compat

COPY apps/backend/package*.json ./
COPY apps/backend/tsconfig.json ./
COPY apps/backend/prisma ./prisma
# We don't COPY src here in base because we'll mount it in dev
# But we need it for builder

ENV PRISMA_SKIP_POSTINSTALL_GENERATE=1
ENV NODE_OPTIONS="--max-old-space-size=4096"

# Increase npm fetch retries and timeout to handle network issues
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

# Update npm and install dependencies with cache mount
RUN --mount=type=cache,target=/root/.npm \
    npm install

RUN npx prisma generate

# Development stage
FROM base AS development
ENV NODE_ENV=development
# We don't COPY src here because we use bind mounts in docker-compose
CMD ["npm", "run", "dev:worker"]

# Builder stage for production
FROM base AS builder
COPY apps/backend/src ./src
RUN npm run build

# Runner stage for production
FROM node:20-alpine AS runner

WORKDIR /app

# Install runtime dependencies for native modules (canvas)
RUN apk add --no-cache \
    pixman \
    cairo \
    pango \
    libjpeg-turbo \
    giflib \
    librsvg \
    openssl

ENV NODE_ENV=production

COPY apps/backend/package*.json ./
COPY apps/backend/prisma ./prisma
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules

RUN mkdir -p /app/uploads && chown -R node:node /app

USER node

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "try { if (require('./dist/worker.js').healthChecker) process.exit(0); else process.exit(1); } catch(e) { process.exit(1); }"

# Use --expose-gc to allow manual garbage collection in job processors
CMD ["node", "--expose-gc", "dist/worker.js"]
