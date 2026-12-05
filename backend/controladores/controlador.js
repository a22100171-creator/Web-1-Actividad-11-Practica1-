//// Devuelve el primer problema encontrado, o un texto vacío si todo está bien.
/*
  datos contiene el cuerpo recibido; creando distingue un registro de una actualización.
  La función devuelve un mensaje con el primer error o una cadena vacía si todo es válido.
*/
function validar(datos, creando) {
//// Rechaza valores que no sean texto, textos vacíos, solo espacios o mayores de 100 caracteres.
  if (!datos || typeof datos.nombre !== 'string' ||
      !datos.nombre.trim() || datos.nombre.trim().length > 100) {
    return 'El nombre debe tener entre 1 y 100 caracteres.';
  }
//// Aplica las mismas reglas al campo materia.
  if (typeof datos.materia !== 'string' ||
      !datos.materia.trim() || datos.materia.trim().length > 100) {
    return 'La materia debe tener entre 1 y 100 caracteres.';
  }
//// La prioridad debe coincidir con una de las opciones permitidas.
  if (!['Alta', 'Media', 'Baja'].includes(datos.prioridad)) {
    return 'Selecciona una prioridad: Alta, Media o Baja.';
  }
//// Al crear se puede omitir el estado o enviar Pendiente; SQLite asigna el valor inicial.
  if (creando && datos.estado !== undefined && datos.estado !== 'Pendiente') {
    return 'Las actividades nuevas deben comenzar en Pendiente.';
  }
//// Al editar se exige uno de los tres estados válidos.
  if (!creando && !['Pendiente', 'En proceso', 'Completada'].includes(datos.estado)) {
    return 'Selecciona un estado válido.';
  }
  return '';
}

//// Recibe el modelo para trabajar con la misma conexión a SQLite.
function crearControlador(modelo) {
  
//// Llama a modelo.listar y envía el arreglo al navegador como JSON.
  function listar(req, res) {
    res.json(modelo.listar());
  }

//// Obtiene el ID de la URL y consulta una actividad; si no existe, responde 404.
  function buscar(req, res) {
    const actividad = modelo.buscar(req.params.id);
    if (!actividad) return res.status(404).json({ error: 'Actividad no encontrada.' });
    res.json(actividad);
  }

/*
  Valida req.body antes de llamar a modelo.crear.
  Recorta los espacios de nombre y materia; devuelve la actividad creada con código 201.
*/
  function crear(req, res) {
    const error = validar(req.body, true);
    if (error) return res.status(400).json({ error });

    const datos = req.body;
    const actividad = modelo.crear({
      nombre: datos.nombre.trim(),
      materia: datos.materia.trim(),
      prioridad: datos.prioridad
    });
    res.status(201).json(actividad);
  }

/*
  Valida los datos de edición y llama a modelo.actualizar con el ID y los campos.
  Devuelve el registro actualizado o un error 404 si el identificador no existe.
*/
  function actualizar(req, res) {
    const error = validar(req.body, false);
    if (error) return res.status(400).json({ error });

    const datos = req.body;
    const actividad = modelo.actualizar(req.params.id, {
      nombre: datos.nombre.trim(),
      materia: datos.materia.trim(),
      prioridad: datos.prioridad,
      estado: datos.estado
    });
    if (!actividad) return res.status(404).json({ error: 'Actividad no encontrada.' });
    res.json(actividad);
  }

//// Solicita al modelo eliminar el ID recibido y confirma el resultado al navegador.
  function eliminar(req, res) {
    const eliminada = modelo.eliminar(req.params.id);
    if (!eliminada) return res.status(404).json({ error: 'Actividad no encontrada.' });
    res.json({ mensaje: 'Actividad eliminada.' });
  }

/*
  Entrega estas funciones al router, que elige cuál ejecutar según la URL y el método.
  res.json envía la respuesta HTTP al navegador; el router no necesita reenviarla.
*/
  return { listar, buscar, crear, actualizar, eliminar };
}

module.exports = { crearControlador };
