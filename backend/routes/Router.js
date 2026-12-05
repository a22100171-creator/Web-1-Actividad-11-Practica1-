const express = require('express');
const { crearControlador } = require('../controladores/controlador');

/*
  Recibe el modelo que creó servidor.js y crea el conjunto de rutas.
  crearControlador(modelo) devuelve las funciones que atenderán las solicitudes.
*/
function crearActividadesRouter(modelo) {
  const router = express.Router();
  const controlador = crearControlador(modelo);

  //// Cada ruta llama directamente a una acción del controlador.
//// GET /api/actividades llama a listar para consultar todas las actividades.
  router.get('/', controlador.listar);
//// GET /api/actividades/:id llama a buscar; Express coloca el ID en req.params.id.
  router.get('/:id', controlador.buscar);
//// POST /api/actividades llama a crear con los datos recibidos en req.body.
  router.post('/', controlador.crear);
//// PUT /api/actividades/:id llama a actualizar para modificar ese registro.
  router.put('/:id', controlador.actualizar);
//// DELETE /api/actividades/:id llama a eliminar.
  router.delete('/:id', controlador.eliminar);

  //// Estas URLs existen, pero no aceptan otros métodos.
  function metodoNoPermitido(req, res) {
//// Allow indica al cliente qué métodos puede utilizar para esa URL.
    let permitidos = 'GET, HEAD, POST';
    if (req.params.id) permitidos = 'GET, HEAD, PUT, DELETE';
    res.set('Allow', permitidos);
    res.status(405).json({ error: 'Método no permitido.' });
  }
  router.all('/', metodoNoPermitido);
  router.all('/:id', metodoNoPermitido);
//// Devuelve el router a servidor.js para montarlo con app.use.
  return router;
}

module.exports = crearActividadesRouter;
