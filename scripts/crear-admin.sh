#!/usr/bin/env bash
set -euo pipefail

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$raiz"

dc=(docker compose "$@")

cantidad="$(
    "${dc[@]}" exec -T -u postgres db \
        psql -X -v ON_ERROR_STOP=1 \
        -U postgres -d tincol_db \
        -Atc "SELECT COUNT(*) FROM tincol.usuario WHERE rol = 'admin';"
)"

if [ "$cantidad" != "0" ]; then
    echo "ERROR: Ya existe un administrador"
    exit 1
fi

echo "========== PRIMER ADMINISTRADOR =========="

read -rp "Nombre: " nombre < /dev/tty
read -rp "Correo: " correo < /dev/tty

if [ -z "$nombre" ] || [ -z "$correo" ]; then
    echo "ERROR: Nombre y correo obligatorios"
    exit 1
fi

read -rsp "Contrasena: " password < /dev/tty
echo

read -rsp "Confirmar contrasena: " confirmacion < /dev/tty
echo

if [ "$password" != "$confirmacion" ]; then
    echo "ERROR: Las contrasenas no coinciden"
    exit 1
fi

if [ "${#password}" -lt 12 ]; then
    echo "ERROR: Se requieren al menos 12 caracteres"
    exit 1
fi

hash="$(
    printf '%s' "$password" |
        "${dc[@]}" exec -T backend \
        node -e "$(cat "$raiz/backend-tincol/scripts/generar-hash.cjs")"
)"

unset password confirmacion

if [[ "$hash" != '$argon2id$'* ]]; then
    echo "ERROR: Hash Argon2id invalido"
    exit 1
fi

{
    printf '%s\n' "$nombre"
    printf '%s\n' "$correo"
    printf '%s\n' "$hash"

    cat <<'SQL'
\getenv admin_nombre ADMIN_NOMBRE
\getenv admin_correo ADMIN_CORREO
\getenv admin_hash ADMIN_HASH

SET log_statement = 'none';
SET log_min_error_statement = 'panic';

SELECT tincol.instalar_primer_admin(
    :'admin_nombre',
    :'admin_correo',
    :'admin_hash'
) AS administrador_id;
SQL

} | "${dc[@]}" exec -T -u postgres db bash -c '
    IFS= read -r ADMIN_NOMBRE
    IFS= read -r ADMIN_CORREO
    IFS= read -r ADMIN_HASH

    export ADMIN_NOMBRE ADMIN_CORREO ADMIN_HASH

    exec psql -X -v ON_ERROR_STOP=1 \
        -U postgres -d tincol_db
'

unset hash

echo "OK: Administrador inicializado"

