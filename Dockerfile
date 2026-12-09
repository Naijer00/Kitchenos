FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable

FROM base AS deps
# Build tools so better-sqlite3 can compile if no prebuilt binary exists
# for this CPU (for example some Raspberry Pi / ARM machines).
RUN apk add --no-cache python3 make g++
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts ./next.config.ts
COPY --from=build /app/src ./src
RUN mkdir -p /app/data
VOLUME ["/app/data"]
ENV HOSTNAME=0.0.0.0 PORT=3000
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
