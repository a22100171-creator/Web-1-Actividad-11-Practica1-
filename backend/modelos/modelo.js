/*
  Modelo: concentra las consultas SQL y la conexión con SQLite.
  El controlador llama a sus métodos y recibe datos; este archivo no modifica la página.
*/
const { DatabaseSync } = require('node:sqlite');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

//// Modelo: toda la persistencia queda encapsulada aquí, con consultas parametrizadas.
class ActividadModelo {
/*
  Se ejecuta al crear new ActividadModelo(archivo) desde servidor.js.
  Crea la carpeta si hace falta y abre o crea el archivo de la base de datos.
*/
  constructor(archivo) {
    if (archivo !== ':memory:') mkdirSync(path.dirname(archivo), { recursive: true });
    this.db = new DatabaseSync(archivo);
/*
  Crea la tabla solo si no existe, conservando los registros anteriores.
  NOT NULL y CHECK protegen los campos; DEFAULT asigna Pendiente al omitir el estado.
  busy_timeout permite esperar brevemente si SQLite encuentra un bloqueo.
*/
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS actividades (
        id TEXT PRIMARY KEY,
        nombre TEXT NOT NULL CHECK(length(trim(nombre)) BETWEEN 1 AND 100),
        materia TEXT NOT NULL CHECK(length(trim(materia)) BETWEEN 1 AND 100),
        estado TEXT NOT NULL DEFAULT 'Pendiente'
          CHECK(estado IN ('Pendiente', 'En proceso', 'Completada')),
        prioridad TEXT NOT NULL CHECK(prioridad IN ('Alta', 'Media', 'Baja'))
      );
    `);
  }

//// SELECT obtiene todos los registros; all devuelve un arreglo, incluso si está vacío.
  listar() {
    return this.db.prepare('SELECT * FROM actividades ORDER BY rowid DESC').all();
  }

/*
  SELECT con WHERE obtiene un registro; get devuelve la fila o undefined.
  El signo ? recibe el ID por separado para utilizar una consulta parametrizada.
*/
  buscar(id) {
    return this.db.prepare('SELECT * FROM actividades WHERE id = ?').get(id);
  }

/*
  Genera un UUID y ejecuta INSERT con nombre, materia y prioridad.
  Al omitir estado, SQLite aplica Pendiente; buscar devuelve el registro completo.
*/
  crear({ nombre, materia, prioridad }) {
    const id = randomUUID();
    this.db.prepare('INSERT INTO actividades (id, nombre, materia, prioridad) VALUES (?, ?, ?, ?)')
      .run(id, nombre, materia, prioridad);
    return this.buscar(id);
  }

/*
  UPDATE modifica solamente la fila cuyo ID coincide.
  run devuelve información de la operación; changes indica las filas afectadas.
*/
  actualizar(id, { nombre, materia, estado, prioridad }) {
    const resultado = this.db.prepare(
      'UPDATE actividades SET nombre = ?, materia = ?, estado = ?, prioridad = ? WHERE id = ?'
    ).run(nombre, materia, estado, prioridad, id);
    return resultado.changes ? this.buscar(id) : null;
  }

//// DELETE elimina solamente la fila del ID recibido y devuelve true si afectó una fila.
  eliminar(id) {
    return this.db.prepare('DELETE FROM actividades WHERE id = ?').run(id).changes > 0;
  }

//// Libera la conexión cuando el servidor emite su evento de cierre.
  cerrar() { this.db.close(); }
}

module.exports = ActividadModelo;
