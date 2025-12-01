// lib/sql-wasm.js
// Nota: este archivo se dejó como wrapper históricamente, pero la carga y
// la inicialización de la base de datos se han centralizado en `js/database.js`.
// Para evitar conflictos (ReferenceError por funciones movidas), este archivo
// ahora es un no-op; la librería SQL.js se carga desde CDN en `index.html`.

// No ejecutar nada aquí. Si necesitas volver a implementar un loader local,
// hazlo conscientemente y evita duplicar funciones de `js/database.js`.

/* noop */