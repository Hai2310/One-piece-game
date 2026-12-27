# Grand Line Duel game server: one image, deployable to any region (VPS, Fly.io, Kubernetes/Agones).
# Build:  docker build -t grandline-server .
# Run:    docker run -p 3000:3000 -v grandline-data:/data --env-file .env grandline-server
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npx vite build

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000 \
    GRANDLINE_DIST_DIR=dist \
    GRANDLINE_DATA_DIR=/data
# tsx runs server.ts directly, so the runtime keeps node_modules from the build stage.
COPY --from=build /app /app
RUN mkdir -p /data && ln -sfn /data /app/.data && chown -R node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["sh", "-c", "node node_modules/.bin/tsx server.ts --prod --port=${PORT}"]
