#!/usr/bin/env bash

set -euo pipefail
umask 077

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

k=(kubectl --context kind-tincol -n tincol)

echo "========== CREAR ADMINISTRADOR =========="

read -r -p "Nombre completo: " nombre
read -r -p "Correo electronico: " correo

read -r -s -p "Contrasena: " password
echo

read -r -s -p "Confirmar contrasena: " confirmacion
echo

if [[ "$password" != "$confirmacion" ]]; then
    echo "ERROR: Las contrasenas no coinciden"
    exit 1
fi

if (( ${#password} < 12 )); then
    echo "ERROR: Se requieren al menos 12 caracteres"
    exit 1
fi

hash="$(
    printf '%s' "$password" |
    "${k[@]}" exec -i deployment/backend -- \
        node -e "$(cat "$raiz/backend-tincol/scripts/generar-hash.cjs")"
)"

unset password confirmacion

if [[ "$hash" != '$argon2id$'* ]]; then
    echo "ERROR: Hash Argon2id invalido"
    exit 1
fi

{
    printf '%s\n' "$nombre" "$correo" "$hash"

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

} | "${k[@]}" exec -i postgres-0 -- bash -c '
    IFS= read -r ADMIN_NOMBRE
    IFS= read -r ADMIN_CORREO
    IFS= read -r ADMIN_HASH

    export ADMIN_NOMBRE ADMIN_CORREO ADMIN_HASH

    exec gosu postgres psql \
        -X \
        -v ON_ERROR_STOP=1 \
        -U postgres \
        -d tincol_db
'

unset hash

echo "OK: Administrador instalado"
