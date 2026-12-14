BEGIN;

INSERT INTO tincol.categoria
    (nombre, descripcion, activo)
VALUES
    ('Camisetas', 'Camisetas y prendas superiores ligeras.', true),
    ('Hoodies', 'Sudaderas y prendas de abrigo superiores.', true),
    ('Pantalones', 'Pantalones, joggers y shorts.', true),
    ('Accesorios', 'Gorras, bolsos y otros accesorios.', true);

INSERT INTO tincol.talla
    (nombre, orden, activo)
VALUES
    ('XS', 1, true),
    ('S', 2, true),
    ('M', 3, true),
    ('L', 4, true),
    ('XL', 5, true),
    ('XXL', 6, true),
    ('Único', 7, true);

COMMIT;
