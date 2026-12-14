# Tincol

Sistema integral de comercio electronico orientado
a la gestion de ventas, inventario, pedidos, pagos,
envios, usuarios y reportes administrativos.

## Tecnologias

- React y Vite
- NestJS y TypeScript
- PostgreSQL 18.6
- Nginx
- Docker y Docker Compose
- Argon2id, JWT y Cloudflare Turnstile

## Estructura

- `front-tincol/`: aplicacion web.
- `backend-tincol/`: API REST y worker.
- `database/`: estructura e inicializacion PostgreSQL.
- `scripts/`: herramientas de instalacion.
- `docs/`: documentacion tecnica.

## Requisitos

- Docker.
- Docker Compose.
- Bash y OpenSSL.
- Git.
- Credenciales Cloudflare Turnstile.
- Configuracion de un servidor SMTP.

## Instalacion

### 1. Clonar el repositorio

```bash
git clone https://github.com/G3rC0/tincol.git
cd tincol
```

El usuario debe disponer de acceso al repositorio privado.

### 2. Generar la configuracion

```bash
./scripts/preparar-entorno.sh
```

Completar las variables de Cloudflare Turnstile,
SMTP y la URL del frontend en `.env`.

### 3. Validar y construir

```bash
docker compose config --quiet
docker compose build
```

### 4. Iniciar los servicios

```bash
docker compose up -d --wait
docker compose ps
```

### 5. Crear el primer administrador

```bash
./scripts/crear-admin.sh
```

El asistente de terminal solicitara el nombre,
correo y contrasena del administrador.

### 6. Acceder a Tincol

- Aplicacion: http://localhost:8080
- API Health: http://localhost:8080/api/health
- Swagger: http://localhost:8080/api/docs

Swagger requiere establecer `SWAGGER_ENABLED=true`.

El puerto puede modificarse mediante `HTTP_PORT`.

## Seguridad

- Las credenciales se generan durante la instalacion.
- Las contrasenas se almacenan mediante Argon2id.
- PostgreSQL utiliza autenticacion SCRAM-SHA-256.
- Los archivos `.env` no deben subirse al repositorio.
- PostgreSQL y NestJS no publican puertos directamente.
- El frontend escucha localmente por defecto.
- Un despliegue publico requiere configurar HTTPS
  y revisar el proxy y las politicas de seguridad.

## Persistencia

Docker administra dos volumenes:

- `postgres_data`: base de datos PostgreSQL.
- `storage_data`: archivos de la aplicacion.

La inicializacion SQL se ejecuta al crear un volumen
PostgreSQL nuevo.

No utilizar `docker compose down -v` si se deben
conservar los datos existentes.

## Administracion

Consultar los servicios:

```bash
docker compose ps
```

Consultar registros:

```bash
docker compose logs --tail 100
```

Detener los servicios:

```bash
docker compose stop
```

Reanudar los servicios:

```bash
docker compose start
```

## Auditoria de secretos

Con Gitleaks instalado:

```bash
gitleaks git . --redact=100 --no-banner
```

## Autor

Gerson Mamani Colmena.

Version: 1.0.0.
