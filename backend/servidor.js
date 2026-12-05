/*
  Punto de entrada del backend: configura Express, conecta las rutas y prepara el servidor.
  Importa el modelo y el router mediante require; ambos se ejecutan dentro de Node.js.
*/
const express = require('express');
const http = require('node:http');
const path = require('node:path');
const ActividadModelo = require('./modelos/modelo');
const crearActividadesRouter = require('./routes/Router');

//// Esta función también permite usar una base temporal durante las pruebas.
function crearAplicacion(archivo = process.env.BASE_DATOS || path.join(__dirname, 'datos', 'actividades.sqlite')) {
/*
  Crea la aplicación Express y una instancia del modelo que abre SQLite.
  La misma instancia del modelo se entrega al router y después al controlador.
*/
  const app = express();
  const modelo = new ActividadModelo(archivo);

//// Convierte el JSON recibido en req.body; limita su tamaño a 16 KiB.
  app.use(express.json({ limit: '16kb', strict: false }));
//// Conecta todas las URLs que comienzan con /api/actividades con Router.js.
  app.use('/api/actividades', crearActividadesRouter(modelo));
//// Entrega los archivos del frontend al navegador cuando se solicitan.
  app.use(express.static(path.join(__dirname, '..', 'frontend')));

//// Este bloque se ejecuta si ninguna ruta anterior atendió la solicitud: responde 404.
  app.use((req, res) => {
    res.status(404).json({ error: 'Ruta no encontrada.' });
  });

  //// Express envía aquí los errores que ocurren al atender una solicitud.
  app.use((error, req, res, next) => {
//// Si ya se empezó a responder, entrega el error al siguiente manejador con next.
    if (res.headersSent) return next(error);
//// Un JSON mal formado responde 400; un cuerpo demasiado grande responde 413.
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'El JSON enviado no es válido.' });
    }
    if (error.type === 'entity.too.large') {
      return res.status(413).json({ error: 'La solicitud es demasiado grande.' });
    }
    console.error(error);
    res.status(500).json({ error: 'No se pudo consultar o guardar la información.' });
  });

/*
  El servidor HTTP utiliza Express para atender cada solicitud.
  Cuando se cierra, el evento close también cierra la conexión del modelo con SQLite.
*/
  const servidor = http.createServer(app);
  servidor.on('close', () => modelo.cerrar());
  return servidor;
}

//// Inicia el puerto solo cuando ejecutamos este archivo directamente.
if (require.main === module) {
  const servidor = crearAplicacion();
//// Usa el puerto de la variable de entorno PORT o, si no está definido, el 3000.
  const puerto = Number(process.env.PORT || 3000);
  servidor.listen(puerto, '127.0.0.1', () => {
    console.log('Sistema de gestión escolar: http://127.0.0.1:' + servidor.address().port);
  });
//// Cierra el servidor al recibir Ctrl+C (SIGINT) o una solicitud de terminación (SIGTERM).
  process.on('SIGINT', () => servidor.close());
  process.on('SIGTERM', () => servidor.close());
}

//// Permite importar crearAplicacion desde las pruebas sin iniciar automáticamente el puerto.
module.exports = { crearAplicacion };
