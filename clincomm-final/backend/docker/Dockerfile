FROM node:20-alpine AS base
WORKDIR /app
# argon2 needs build tools on alpine
RUN apk add --no-cache python3 make g++

FROM base AS deps
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY package.json tsconfig.json ./
COPY prisma ./prisma
COPY src ./src
RUN npx prisma generate
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
RUN apk add --no-cache openssl
RUN addgroup -S clincomm && adduser -S clincomm -G clincomm
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json ./
RUN chown -R clincomm:clincomm /app
USER clincomm

EXPOSE 4000
# Migrations are run by a separate CI/CD or compose migrate job.
CMD ["node", "dist/index.js"]
