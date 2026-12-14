FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM nginx:stable-alpine
ENV READHUB_AUTH_URL=http://host.docker.internal:8000/api/v1 \
    READHUB_BOOKS_URL=http://host.docker.internal:8001/api/v1 \
    READHUB_FEED_URL=http://host.docker.internal:8002/api/v1 \
    NGINX_ENVSUBST_FILTER="^READHUB_(AUTH|BOOKS|FEED)_URL$"

COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
