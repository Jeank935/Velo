-- Usuarios ficticios para desarrollo, uno por actor de la wiki. El "sub" es el que
-- firma `npm run token -- <sub>`. No usar en producción.

INSERT INTO acceso.usuario (sub_identidad, correo, nombre, rol_codigo) VALUES
    ('dev-analista', 'analista.bi@ejemplo.test',   'Analista BI (demo)',           'analista'),
    ('dev-jefe',     'jefe.zamora@ejemplo.test',   'Jefe de Distribución Zamora (demo)', 'jefe'),
    ('dev-admin',    'admin@ejemplo.test',         'Administrador del sistema (demo)',   'admin');

-- El Jefe de Distribución de prueba solo ve Zamora Chinchipe (alcance territorial, CU-6.3).
INSERT INTO acceso.usuario_territorio (usuario_id, provincia_codigo_dpa)
SELECT id, '19' FROM acceso.usuario WHERE sub_identidad = 'dev-jefe';
