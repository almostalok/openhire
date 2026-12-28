FROM node:24-bookworm-slim AS deps
WORKDIR /srv/openhire
RUN npm install -g pnpm@11.25.0
COPY package.json pnpm-lock.yaml ./
FROM deps AS build
RUN pnpm install --frozen-lockfile
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
FROM deps AS runtime_deps
RUN pnpm install --prod --frozen-lockfile
FROM node:24-bookworm-slim
WORKDIR /srv/openhire
COPY --from=runtime_deps /srv/openhire/node_modules ./node_modules
COPY --from=build /srv/openhire/dist ./dist
COPY --from=build /srv/openhire/out ./out
ENV NODE_ENV=production OH_PUBLIC_DEPLOYMENT=1 OH_DEMO=0 OH_REQUIRE_VERIFICATION=1 OH_AI=off PORT=3210
USER node
HEALTHCHECK --interval=30s --timeout=6s --start-period=30s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node","dist/api/main.js"]
