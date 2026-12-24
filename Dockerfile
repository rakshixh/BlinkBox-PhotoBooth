# syntax=docker/dockerfile:1

# Builds the site into plain files. None of this stage ends up in the final image.
FROM node:22-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# The build downloads the Google fonts once, then the site serves them itself.
RUN BUILD_STATIC=true npm run build && node docker/write-nginx-config.mjs /app/nginx.conf

# Runs as a non-root user.
FROM nginxinc/nginx-unprivileged:stable-alpine-slim
COPY --from=build /app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/out /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --start-interval=1s \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
