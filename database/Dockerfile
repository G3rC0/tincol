FROM postgres:18.6

ENV POSTGRES_HOST_AUTH_METHOD=scram-sha-256
ENV POSTGRES_INITDB_ARGS="--encoding=UTF8 --locale=es_BO.UTF-8 --auth-host=scram-sha-256 --auth-local=peer"

RUN localedef -i es_BO -c -f UTF-8 \
    -A /usr/share/locale/locale.alias es_BO.UTF-8

COPY schema/tincol-schema.sql /opt/tincol/schema/tincol-schema.sql

COPY init/01_roles.sql /docker-entrypoint-initdb.d/01_roles.sql
COPY init/02_schema.sql /docker-entrypoint-initdb.d/02_schema.sql
COPY init/03_datos_iniciales.sql /docker-entrypoint-initdb.d/03_datos_iniciales.sql

COPY init/04_permisos.sql /docker-entrypoint-initdb.d/04_permisos.sql

COPY init/05_credenciales.sh /docker-entrypoint-initdb.d/05_credenciales.sh

# Permisos reproducibles independientemente del umask del host
RUN chmod 755 /opt/tincol /opt/tincol/schema /docker-entrypoint-initdb.d \
    && chmod 644 /opt/tincol/schema/tincol-schema.sql \
    && chmod 644 /docker-entrypoint-initdb.d/*.sql \
    && chmod 755 /docker-entrypoint-initdb.d/05_credenciales.sh
