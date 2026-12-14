# Tincol sobre Kubernetes

Implementacion local del sistema Tincol mediante Kind.

## Tecnologias

- Kubernetes 1.37.0
- Kind 0.33.0
- React y Nginx
- NestJS
- PostgreSQL 18.6
- Mailpit

## Arquitectura

- StatefulSet para PostgreSQL.
- Deployments para frontend, backend, worker y Mailpit.
- Services internos de tipo ClusterIP.
- ConfigMaps y Secrets.
- Dos volumenes persistentes de 5 GiB.

## Despliegue

Crear el cluster:

    kind create cluster --name tincol --wait 180s

Construir las imagenes:

    docker build -t tincol-k8s-postgres:18.6 ./database

    docker build -t tincol-k8s-backend:1.0.1 ./backend-tincol

    docker build \
      --build-arg VITE_API_URL=/api \
      --build-arg VITE_APP_NAME=Tincol \
      --build-arg VITE_USE_MOCK=false \
      --build-arg VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA \
      -t tincol-k8s-frontend:1.0.1 ./front-tincol

Importar las imagenes:

    kind load docker-image \
      tincol-k8s-postgres:18.6 \
      tincol-k8s-backend:1.0.1 \
      tincol-k8s-frontend:1.0.1 \
      --name tincol

Mailpit debe importarse tambien al cluster.

Antes de aplicar los manifiestos se deben generar los
Secrets de PostgreSQL, backend, SMTP y TLS, junto con
el ConfigMap de la autoridad certificadora.

Aplicar los manifiestos:

    kubectl --context kind-tincol apply -k kubernetes/

Crear el administrador:

    ./kubernetes/crear-admin.sh

## Acceso local

Frontend:

    kubectl --context kind-tincol -n tincol \
      port-forward --address 127.0.0.1 svc/frontend 8084:80

Mailpit:

    kubectl --context kind-tincol -n tincol \
      port-forward --address 127.0.0.1 svc/mailpit 8025:8025

## Direcciones

- Aplicacion: http://127.0.0.1:8084
- Swagger: http://127.0.0.1:8084/api/docs
- Mailpit: http://127.0.0.1:8025

## Verificacion

    kubectl --context kind-tincol -n tincol \
      get pods,svc,deployments,statefulset,pvc

## Resultados

- Cinco pods en ejecucion.
- Dos volumenes persistentes.
- API REST y Swagger operativos.
- Autenticacion SMTP con STARTTLS.
- Creacion de administrador validada.
- Recuperacion de contrasena validada.

## Seguridad

Las credenciales y certificados privados no se versionan.
Las claves Turnstile utilizadas son exclusivamente de prueba.

Este despliegue corresponde a un entorno academico local,
no a una infraestructura de produccion.

