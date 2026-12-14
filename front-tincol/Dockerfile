# ==========================================
# ETAPA 1: Compilación de React con Vite
# ==========================================
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

ARG VITE_API_URL=/api
ARG VITE_APP_NAME=Tincol
ARG VITE_USE_MOCK=false
ARG VITE_TURNSTILE_SITE_KEY

ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_APP_NAME=${VITE_APP_NAME}
ENV VITE_USE_MOCK=${VITE_USE_MOCK}
ENV VITE_TURNSTILE_SITE_KEY=${VITE_TURNSTILE_SITE_KEY}

RUN npm run build

# Garantizar permisos de lectura para Nginx
RUN chmod -R a+rX /app/dist

# ==========================================
# ETAPA 2: Servidor web Nginx
# ==========================================
FROM nginx:stable-alpine AS production

RUN rm -rf /usr/share/nginx/html/*

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=builder /app/dist/ /usr/share/nginx/html/

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
