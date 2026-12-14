#!/usr/bin/env bash
set -euo pipefail
umask 077

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
destino="${1:-$raiz/.env}"

if [ -e "$destino" ] || [ -L "$destino" ]; then
    echo "ERROR: El archivo de configuracion ya existe"
    exit 1
fi

temporal="$(mktemp "$(dirname "$destino")/.tincol-env.XXXXXX")"
trap 'rm -f "$temporal"' EXIT

while IFS= read -r linea || [ -n "$linea" ]; do

    case "$linea" in
        POSTGRES_PASSWORD=|DB_API_PASSWORD=|DB_AUTH_PASSWORD=|DB_WORKER_PASSWORD=|DB_WORKER_APP_PASSWORD=|JWT_SECRET=|TOKEN_ENCRYPTION_KEY=)

            valor="$(openssl rand -hex 32)"

            printf '%s=%s\n' "${linea%%=*}" "$valor"
            ;;

        *)
            printf '%s\n' "$linea"
            ;;
    esac

done < "$raiz/.env.example" > "$temporal"

chmod 600 "$temporal"

ln -- "$temporal" "$destino"

echo "OK: Configuracion generada"
echo "Archivo: $destino"
echo "Completar las variables Turnstile y SMTP antes de iniciar."

