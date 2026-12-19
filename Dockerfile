# Build dist with npm run build first. The same tested files go to Pages and Docker.
# Nginx 1.30.9 / Alpine slim, resolved from the official registry on 2026-12-19.
# CI scans the resulting image; the pinned base is not a permanent clean bill.
FROM nginx:stable-alpine-slim@sha256:2192246648c6f5e77d39051cc572201eca0eb006a4bad0347eeab4768415b682
RUN apk add --no-cache --upgrade libcrypto3 libssl3
COPY ops/nginx.conf /etc/nginx/nginx.conf
COPY dist/ /usr/share/nginx/html/
USER 101:101
EXPOSE 8080
STOPSIGNAL SIGQUIT
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
