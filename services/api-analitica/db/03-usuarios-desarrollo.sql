-- Usuarios ficticios para desarrollo, uno por rol. El "sub" es el que firma
-- `npm run token -- <sub>`. No usar en producción.

INSERT INTO acceso.usuario (sub_identidad, correo, nombre, rol_codigo) VALUES
    ('dev-gerente',  'gerente@ejemplo.test',  'Gerencia (demo)',          'gerente'),
    ('dev-jefe',     'jefe@ejemplo.test',     'Jefatura Zamora (demo)',   'jefe'),
    ('dev-analista', 'analista@ejemplo.test', 'Analista (demo)',          'analista'),
    ('dev-operador', 'operador@ejemplo.test', 'Operaciones (demo)',       'operador'),
    ('dev-admin',    'admin@ejemplo.test',    'Administración (demo)',    'admin');

-- La jefatura de prueba solo ve Zamora Chinchipe, para probar el filtro territorial.
INSERT INTO acceso.usuario_territorio (usuario_id, provincia_codigo_dpa)
SELECT id, '19' FROM acceso.usuario WHERE sub_identidad = 'dev-jefe';
