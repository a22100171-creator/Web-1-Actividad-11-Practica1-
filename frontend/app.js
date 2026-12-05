//// Busca un elemento del HTML por su id.
function elemento(id) {
  return document.getElementById(id);
}

//// Copia temporal de los registros consultados al servidor; los datos permanentes están en SQLite.
let actividades = [];
//// null significa registro nuevo; un ID significa que guardar debe actualizar esa actividad.
let idEdicion = null;
//// Evita guardar, editar o eliminar repetidamente mientras hay una operación pendiente.
let ocupado = false;

//// Todas las solicitudes de esta página usan la misma API.
/*
  Punto de comunicación con el backend: recibe ruta, método HTTP y datos opcionales.
  Por defecto realiza GET /api/actividades; devuelve el JSON o lanza un error.
*/
async function solicitar(ruta = '', metodo = 'GET', datos) {
  const opciones = {
    method: metodo,
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }
  };
//// Convierte los datos a texto JSON solo cuando la solicitud necesita un cuerpo.
  if (datos !== undefined) opciones.body = JSON.stringify(datos);

//// fetch envía HTTP a servidor.js, que entrega la solicitud a Router.js.
  const respuesta = await fetch('/api/actividades' + ruta, opciones);
//// Espera el JSON enviado por el controlador y lo convierte en un valor JavaScript.
  const resultado = await respuesta.json();
//// Los códigos de error HTTP no lanzan una excepción en fetch: se comprueban aquí.
  if (!respuesta.ok) throw new Error(resultado.error);
  return resultado;
}

//// Muestra un aviso general y activa el estilo de error cuando el segundo argumento es true.
function mensaje(texto, error = false) {
  elemento('mensaje').textContent = texto;
  elemento('mensaje').classList.toggle('error', error);
}

//// Activa o desactiva el formulario y las acciones de la tabla.
function bloquear(valor) {
//// Deshabilita el fieldset y los botones de las filas mientras termina la operación.
  ocupado = valor;
  elemento('campos').disabled = valor;
  for (const boton of elemento('actividades').querySelectorAll('button')) {
    boton.disabled = valor;
  }
}

//// La búsqueda y el filtro trabajan sobre los datos ya cargados.
function dibujar() {
//// Normaliza el texto a minúsculas y lee el filtro de estado seleccionado.
  const busqueda = elemento('buscar').value.trim().toLowerCase();
  const estado = elemento('filtro').value;
  const tabla = elemento('actividades');
//// Borra las filas anteriores antes de construir la tabla; no borra registros de SQLite.
  tabla.replaceChildren();
  let cantidad = 0;

  for (const actividad of actividades) {
//// Recorre cada actividad y omite con continue las que no cumplen búsqueda y estado.
    const texto = (actividad.nombre + ' ' + actividad.materia).toLowerCase();
    if (!texto.includes(busqueda)) continue;
    if (estado !== '' && actividad.estado !== estado) continue;

    const fila = document.createElement('tr');
    //// Esta plantilla es fija. Los datos del usuario se colocan con textContent.
    fila.innerHTML = `
      <td class="task-title"></td>
      <td></td>
      <td><span class="badge"></span></td>
      <td><span class="badge"></span></td>
      <td><div class="actions">
        <button type="button" class="secondary">Editar</button>
        <button type="button" class="danger">Eliminar</button>
      </div></td>`;

//// Coloca nombre y materia como texto; los índices de las celdas empiezan en cero.
    fila.cells[0].textContent = actividad.nombre;
    fila.cells[1].textContent = actividad.materia;
//// Obtiene el span del estado y asigna una clase CSS para mostrar su color.
    const estadoVista = fila.cells[2].firstElementChild;
    estadoVista.textContent = actividad.estado;
    if (actividad.estado === 'Pendiente') estadoVista.classList.add('pending');
    if (actividad.estado === 'En proceso') estadoVista.classList.add('progress');
    if (actividad.estado === 'Completada') estadoVista.classList.add('done');

//// Hace lo mismo con la prioridad.
    const prioridadVista = fila.cells[3].firstElementChild;
    prioridadVista.textContent = actividad.prioridad;
    if (actividad.prioridad === 'Alta') prioridadVista.classList.add('high');
    if (actividad.prioridad === 'Media') prioridadVista.classList.add('medium');
    if (actividad.prioridad === 'Baja') prioridadVista.classList.add('low');

/*
  Conecta cada botón con la actividad de esa fila usando una función flecha.
  Editar carga el formulario; eliminar pide confirmación y después envía DELETE.
*/
    const botones = fila.querySelectorAll('button');
    botones[0].onclick = () => editar(actividad);
    botones[1].onclick = () => eliminar(actividad);
    botones[0].setAttribute('aria-label', 'Editar ' + actividad.nombre);
    botones[1].setAttribute('aria-label', 'Eliminar ' + actividad.nombre);
    botones[0].disabled = ocupado;
    botones[1].disabled = ocupado;
    tabla.append(fila);
    cantidad++;
  }

//// Muestra la tabla si hay coincidencias; en caso contrario, muestra el mensaje de vacío.
  elemento('tabla').hidden = cantidad === 0;
  elemento('vacio').hidden = cantidad > 0;
  elemento('texto-vacio').textContent = 'No hay actividades para mostrar.';
  elemento('resultado').textContent = 'Mostrando ' + cantidad + ' de ' + actividades.length + ' actividades';
}

//// Después de cada cambio se vuelve a consultar SQLite a través de la API.
/*
  Realiza GET mediante solicitar, guarda la lista en actividades y llama a dibujar.
  Devuelve true si pudo cargar; si falla, muestra Reintentar y devuelve false.
*/
async function cargar() {
  elemento('reintentar').hidden = true;
  try {
    actividades = await solicitar();
    dibujar();
    return true;
  } catch (error) {
    mensaje('No se pudo actualizar la tabla. Pulsa Reintentar. ' + error.message, true);
    elemento('reintentar').hidden = false;
    return false;
  }
}

/*
  Vuelve al modo de registro, restablece los campos y deja el estado inicial Pendiente.
  No modifica la base de datos: únicamente cambia el formulario.
*/
function limpiar() {
  idEdicion = null;
  elemento('formulario').reset();
  elemento('estado').disabled = true;
  elemento('titulo-formulario').textContent = 'Nueva actividad';
  elemento('guardar').textContent = 'Guardar actividad';
  elemento('cancelar').hidden = true;
  elemento('ayuda-estado').textContent = 'Las actividades nuevas comienzan en Pendiente.';
  elemento('error-formulario').textContent = '';
}

/*
  Recibe la actividad de la fila, guarda su ID y copia sus datos al formulario.
  Habilita el estado; la modificación se enviará después mediante guardar.
*/
function editar(actividad) {
  if (ocupado) return;
  idEdicion = actividad.id;
  elemento('nombre').value = actividad.nombre;
  elemento('materia').value = actividad.materia;
  elemento('prioridad').value = actividad.prioridad;
  elemento('estado').value = actividad.estado;
  elemento('estado').disabled = false;
  elemento('titulo-formulario').textContent = 'Editar actividad';
  elemento('guardar').textContent = 'Guardar cambios';
  elemento('cancelar').hidden = false;
  elemento('ayuda-estado').textContent = 'Actualiza el estado según tu avance.';
  elemento('error-formulario').textContent = '';
  mensaje('');
  elemento('nombre').focus();
}

/*
  Atiende el submit del formulario, valida los campos y envía POST o PUT.
  Tras confirmar el guardado, limpia el formulario y vuelve a consultar la lista con cargar.
*/
async function guardar(evento) {
//// Evita el envío tradicional y la recarga completa; el envío se hará mediante fetch.
  evento.preventDefault();
  if (ocupado) return;
//// Construye el objeto que recibirá el controlador en req.body.
  const datos = {
    nombre: elemento('nombre').value.trim(),
    materia: elemento('materia').value.trim(),
    prioridad: elemento('prioridad').value,
    estado: elemento('estado').value
  };
  elemento('error-formulario').textContent = '';
  if (!datos.nombre || !datos.materia || datos.nombre.length > 100 || datos.materia.length > 100) {
    elemento('error-formulario').textContent = 'Nombre y materia deben tener entre 1 y 100 caracteres.';
    return;
  }
  if (!datos.prioridad) {
    elemento('error-formulario').textContent = 'Selecciona una prioridad.';
    return;
  }

  bloquear(true);
  mensaje('');
  try {
//// Sin ID registra una actividad; con ID modifica la actividad seleccionada.
    if (idEdicion === null) {
      await solicitar('', 'POST', datos);
    } else {
      await solicitar('/' + idEdicion, 'PUT', datos);
    }
    limpiar();
    if (await cargar()) mensaje('Actividad guardada.');
  } catch (error) {
    elemento('error-formulario').textContent = error.message;
//// Se ejecuta tanto si la operación tuvo éxito como si falló, para reactivar los controles.
  } finally {
    bloquear(false);
  }
}

/*
  Pide confirmación antes de enviar DELETE con el ID de la actividad.
  Si se eliminó la actividad editada, limpia el formulario y después recarga la lista.
*/
async function eliminar(actividad) {
  if (ocupado) return;
  if (!confirm('¿Eliminar la actividad «' + actividad.nombre + '»?')) return;
  bloquear(true);
  mensaje('');
  try {
    await solicitar('/' + actividad.id, 'DELETE');
    if (idEdicion === actividad.id) limpiar();
    if (await cargar()) mensaje('Actividad eliminada.');
  } catch (error) {
    mensaje(error.message, true);
  } finally {
    bloquear(false);
  }
}

//// Eventos de la página.
//// Conecta las acciones del usuario con las funciones; las funciones se ejecutan al ocurrir el evento.
elemento('formulario').addEventListener('submit', guardar);
elemento('cancelar').addEventListener('click', limpiar);
//// Buscar y cambiar el filtro solo ejecutan dibujar sobre la lista ya cargada.
elemento('buscar').addEventListener('input', dibujar);
elemento('filtro').addEventListener('change', dibujar);
elemento('reintentar').addEventListener('click', async () => {
  if (await cargar()) mensaje('Actividades cargadas.');
});
//// Primera carga: al abrir la página solicita las actividades guardadas y construye la tabla.
cargar();
