# Flujo de desarrollo de Tincol

## Ramas

- `main`: código estable y validado. No realizar cambios directos.
- `feature/<nombre>`: funcionalidad nueva.
- `fix/<nombre>`: corrección de errores.
- `hotfix/<nombre>`: corrección urgente.
- `docs/<nombre>`, `ci/<nombre>` o `chore/<nombre>`: documentación, automatización y mantenimiento.

El proyecto utiliza ramas temporales a partir de main, sin una rama develop permanente mientras exista un único desarrollador.

## Procedimiento

1. Actualizar main: `git switch main && git pull --ff-only`.
2. Crear una rama: `git switch -c feature/nombre`.
3. Realizar los cambios y ejecutar las comprobaciones correspondientes (compilación, pruebas, validación Docker y auditoría Gitleaks).
4. Revisar `git status` y `git diff`; agregar sólo los archivos necesarios.
5. Crear un commit descriptivo y publicar la rama: `git push -u origin HEAD`.
6. Abrir un pull request hacia main, indicar los cambios, el alcance y los resultados reales de las pruebas.
7. Revisar el diff; integrar sólo si las comprobaciones aplicables son satisfactorias.
8. Actualizar main con `git pull --ff-only` y eliminar la rama temporal una vez integrada. No borrar etiquetas.

## Convenciones

Usar mensajes como `feat: agregar filtro de pedidos`, `fix: corregir validación`, `docs: actualizar instalación`, `test: agregar regresión`, `ci: validar compilación` y `chore: actualizar herramientas`.

Versiones: `vMAJOR.MINOR.PATCH`. Usar PATCH para correcciones compatibles, MINOR para funcionalidades compatibles y MAJOR para cambios incompatibles. Crear etiquetas anotadas únicamente para versiones validadas; no mover etiquetas publicadas.

Nunca versionar credenciales, datos reales, respaldos, claves privadas ni archivos generados. Auditar los cambios con Gitleaks antes de publicarlos.

## Protección de main

No realizar push directo, force push ni eliminar main. Si el plan de GitHub admite reglas para repositorios privados, exigir pull request, bloquear force pushes y borrado de main, y exigir las comprobaciones CI una vez que estén disponibles. Mientras no haya reglas efectivas, estas restricciones son una política de trabajo manual.

La integración continua se implementará en la fase 6.2; no se debe interpretar este documento como una comprobación automática ya habilitada.
