FROM node:20-alpine AS base

WORKDIR /app

COPY package.json package-lock.json ./

# Increase npm fetch retries and timeout to handle network issues
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

# Update npm and install dependencies with cache mount
RUN --mount=type=cache,target=/root/.npm \
    npm install

# Development stage
FROM base AS development
ENV NODE_ENV=development
# We don't COPY . . here because we use bind mounts in docker-compose
CMD ["npm", "run", "dev"]

# Builder stage for production
FROM base AS builder
COPY . .

ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_WS_URL
ARG NEXT_PUBLIC_AI_GENERATION_URL

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_WS_URL=$NEXT_PUBLIC_WS_URL
ENV NEXT_PUBLIC_AI_GENERATION_URL=$NEXT_PUBLIC_AI_GENERATION_URL

# Build Next.js application
RUN --mount=type=cache,target=/app/.next/cache \
    npm run build

FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV production
ENV HOSTNAME 0.0.0.0

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000', (r) => {process.exit([200, 301, 302, 307, 308].includes(r.statusCode) ? 0 : 1)})"

CMD ["node", "server.js"]
