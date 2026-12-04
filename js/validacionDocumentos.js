/* ------------------------------------------------------------------------------------- */
/*                  VALIDACIÓN DE DOCUMENTOS CON IA (backend Portal PROGEN)              */
/* ------------------------------------------------------------------------------------- */
/*
  Cada documento cuyo tipo en el catálogo tiene `tipoValidacion` se manda a
  POST /validacion-documentos (URL en config.js) apenas se elige el archivo.
  Si la IA lo aprueba, guarda el `comprobante`: sin él el backend no deja
  subir ese archivo. Mientras un documento esté pendiente o rechazado, el
  envío queda bloqueado (ver validaciones.js) y se muestra el `motivo`.
*/

/*
  Estado por input de archivo (clave: id del input):
  { archivo, estado: 'pendiente' | 'valido' | 'rechazado' | 'esperandoDatos' | 'listo',
    motivo, comprobante, referencia, subido: { archivo, adjuntoId } }
  'listo' es un archivo sin validación con IA que ya pasó tamaño y tipo.
*/
const estadoArchivos = {};

/* Contador por input para descartar respuestas de validaciones viejas. */
const intentoValidacion = {};

function numeroIdentificacion() {
  const tipo = document.getElementById("t_identificacion").value;
  const campo = tipo === "NIT" ? "numeroNIT" : tipo === "CC" ? "cc" : null;
  return campo ? document.getElementById(campo).value.replace(/\D/g, "") : "";
}

/** Lo que la API exige comparar: el NIT para el RUT y la cédula si el cliente es persona con CC. */
function datosReferencia(documento) {
  if (documento.tipoValidacion === "rut") return { nit: numeroIdentificacion() };
  if (documento.id === "copia_cedula" && document.getElementById("t_identificacion").value === "CC") {
    return { numeroDocumento: numeroIdentificacion() };
  }
  return {};
}

function faltaReferencia(referencia) {
  return Object.keys(referencia).some(function (campo) {
    return !referencia[campo];
  });
}

/** Pinta la fila según estadoArchivos (interfaz.js) y actualiza el panel y el bloqueo del envío. */
function pintarEstado(input, mensaje) {
  pintarEstadoDocumento(input, mensaje);
  refrescarExpediente();
}

function archivoABase64(file) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result.split(",")[1]);
    fr.onerror = reject;
    fr.readAsDataURL(file);
  });
}

/** Revisa tamaño y tipo con los límites del catálogo; devuelve el motivo o null. */
function motivoArchivoNoPermitido(documento, file) {
  const limites = catalogo.adjuntos;
  if (file.size === 0) return "El archivo está vacío.";
  if (file.size > limites.tamanoMaximoBytes) {
    return "El archivo supera el máximo de " + Math.round(limites.tamanoMaximoBytes / 1048576) + " MB.";
  }
  if (documento.tipoValidacion) {
    if (limites.tiposParaValidacion.indexOf(file.type) < 0)
      return "Este documento se sube sólo en PDF o imagen (PNG, JPG o WEBP).";
  } else if (limites.tiposPermitidos.indexOf(file.type) < 0) {
    return "Sólo se permiten PDF, imágenes y documentos de Word o Excel.";
  }
  return null;
}

async function validarDocumentoConIA(input, documento, file) {
  const estado = estadoArchivos[input.id];
  const intento = (intentoValidacion[input.id] || 0) + 1;
  intentoValidacion[input.id] = intento;
  const referencia = datosReferencia(documento);
  estado.referencia = JSON.stringify(referencia);
  estado.comprobante = null;

  if (faltaReferencia(referencia)) {
    estado.estado = "esperandoDatos";
    estado.motivo = "Escribe el número de identificación del cliente para verificar este documento.";
    pintarEstado(input, estado.motivo);
    return;
  }

  estado.estado = "pendiente";
  estado.motivo = null;
  pintarEstado(input);

  try {
    const contenido = await archivoABase64(file);
    const respuesta = await fetch(VALIDACION_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tipoDocumento: documento.tipoValidacion,
        archivo: { filename: file.name, mimeType: file.type, contenido: contenido },
        datosReferencia: referencia,
      }),
    });
    const resultado = await respuesta.json().catch(() => ({}));
    if (intentoValidacion[input.id] !== intento) return;

    if (!respuesta.ok) {
      estado.estado = "rechazado";
      estado.motivo = resultado.message || "No se pudo validar el documento. Intenta de nuevo.";
    } else if (resultado.valido && resultado.comprobante) {
      estado.estado = "valido";
      estado.comprobante = resultado.comprobante;
    } else {
      estado.estado = "rechazado";
      estado.motivo = resultado.motivo || "El documento no pasó la validación.";
    }
    pintarEstado(input, estado.motivo);
  } catch (error) {
    if (intentoValidacion[input.id] !== intento) return;
    estado.estado = "rechazado";
    estado.motivo = "No se pudo contactar el servicio de validación. Vuelve a elegir el archivo para intentarlo de nuevo.";
    pintarEstado(input, estado.motivo);
    console.error("Error validando documento con IA:", error);
  }
}

function archivoElegido(input) {
  const file = input.files && input.files[0];
  if (!file) {
    delete estadoArchivos[input.id];
    pintarEstado(input);
    return;
  }

  const documento = documentoDeCampo(input.name);
  const anterior = estadoArchivos[input.id];
  // Conserva lo ya subido a este borrador para reemplazarlo en vez de duplicarlo.
  estadoArchivos[input.id] = { archivo: file, subido: anterior ? anterior.subido : null };

  const motivo = motivoArchivoNoPermitido(documento, file);
  if (motivo) {
    estadoArchivos[input.id].estado = "rechazado";
    estadoArchivos[input.id].motivo = motivo;
    pintarEstado(input, motivo);
    return;
  }
  if (!documento.tipoValidacion) {
    estadoArchivos[input.id].estado = "listo";
    pintarEstado(input);
    return;
  }
  validarDocumentoConIA(input, documento, file);
}

/**
 * Si cambia el tipo o el número de identificación, el RUT y la cédula ya
 * validados quedan con otro número: se vuelven a validar con el nuevo.
 */
function revalidarDocumentosConReferencia() {
  document.querySelectorAll('#archivos input[type="file"]').forEach(function (input) {
    const estado = estadoArchivos[input.id];
    if (!estado || !estado.referencia) return;
    const documento = documentoDeCampo(input.name);
    if (JSON.stringify(datosReferencia(documento)) !== estado.referencia) {
      validarDocumentoConIA(input, documento, estado.archivo);
    }
  });
}

/**
 * Deja el documento sin archivo (el cliente lo subió donde no era). Si ya
 * había subido a la solicitud en un intento de envío anterior, también se
 * borra allá; si eso falla, el archivo se conserva y se avisa.
 */
async function quitarArchivo(input) {
  const estado = estadoArchivos[input.id];
  if (enviando) return;
  if (estado && estado.subido && envio) {
    try {
      await llamarApi("/" + envio.numero + "/adjuntos/" + estado.subido.adjuntoId, { method: "DELETE", registro: true });
    } catch (error) {
      // 404: el borrador ya no existe; el próximo envío crea otro sin este archivo.
      if (error.status !== 404) {
        mostrarError("No se pudo quitar el archivo: " + error.message);
        return;
      }
    }
  }
  intentoValidacion[input.id] = (intentoValidacion[input.id] || 0) + 1; // descarta una revisión en curso
  input.value = "";
  archivoElegido(input);
  enfocar(input);
}

/** El backend rechazó el comprobante o el archivo: hay que volver a validarlo. */
function invalidarDocumento(input, motivo) {
  const estado = estadoArchivos[input.id];
  if (!estado) return;
  estado.estado = "rechazado";
  estado.motivo = motivo;
  estado.comprobante = null;
  pintarEstado(input, motivo + " Vuelve a elegir el archivo.");
}

function configurarInput(input) {
  const documento = documentoDeCampo(input.name);
  input.accept = (
    documento && documento.tipoValidacion ? catalogo.adjuntos.tiposParaValidacion : catalogo.adjuntos.tiposPermitidos
  ).join(",");
  input.addEventListener("change", function () {
    archivoElegido(this);
  });
}

function configurarInputsDeArchivo() {
  // Copia limpia de las filas que se piden por integrante, antes de prepararlas.
  document.querySelectorAll("#archivos .documento[data-por-integrante]").forEach(function (fila) {
    plantillasIntegrante[fila.dataset.campo] = fila.cloneNode(true);
    const agregar = elemento("button", "boton-terciario doc-agregar", "Agregar el de otro integrante");
    agregar.type = "button";
    agregar.dataset.campo = fila.dataset.campo;
    agregar.hidden = true;
    agregar.addEventListener("click", function () {
      agregarIntegrante(fila.dataset.campo);
    });
    fila.after(agregar);
  });

  document.querySelectorAll('#archivos input[type="file"]').forEach(configurarInput);
  ["cc", "numeroNIT"].forEach(function (id) {
    document.getElementById(id).addEventListener("change", revalidarDocumentosConReferencia);
  });
  prepararFilasDocumentos();
}

/* ---------------------  Consorcio: un archivo por integrante  -------------------- */
/*
  Cámara de Comercio, estados financieros, renta y el formato firmado se piden
  de cada integrante del consorcio. Cada integrante adicional es una fila más
  (data-extra) con su propio input: se valida y se sube por separado, con la
  misma categoría. Sólo la primera fila es obligatoria.
*/
const plantillasIntegrante = {};
let siguienteIntegrante = 1;

function agregarIntegrante(campo) {
  const plantilla = plantillasIntegrante[campo];
  const boton = document.querySelector('#archivos .doc-agregar[data-campo="' + campo + '"]');
  if (!plantilla || !boton) return;

  const n = ++siguienteIntegrante;
  const fila = plantilla.cloneNode(true);
  fila.dataset.extra = "1";
  delete fila.dataset.porIntegrante;
  const input = fila.querySelector('input[type="file"]');
  input.id += "-" + n;
  input.value = "";
  fila.querySelector(".doc-nombre").htmlFor = input.id;
  fila.lastElementChild.id += "-" + n;

  const quitar = elemento("button", "boton-terciario", "Quitar");
  quitar.type = "button";
  quitar.addEventListener("click", function () {
    quitarIntegrante(fila);
    boton.focus();
  });
  fila.querySelector(".doc-titulo").appendChild(quitar);

  boton.before(fila);
  configurarInput(input);
  prepararFila(fila);
  numerarIntegrantes(campo);
  quitar.setAttribute("aria-label", "Quitar " + fila.querySelector(".doc-nombre").textContent);
  actualizarDocumentos();
  input.focus();
}

function quitarIntegrante(fila) {
  const campo = fila.dataset.campo;
  delete estadoArchivos[fila.querySelector('input[type="file"]').id];
  fila.remove();
  numerarIntegrantes(campo);
  refrescarExpediente();
}

/** Al dejar de ser consorcio (o al reiniciar) se quitan las filas de otros integrantes. */
function quitarIntegrantesAdicionales() {
  document.querySelectorAll("#archivos .documento[data-extra]").forEach(quitarIntegrante);
}

/**
 * Consultada por validaciones.js antes de permitir el envío: devuelve el
 * mensaje que bloquea el envío, o null si todos los archivos elegidos están
 * listos (validados por la IA cuando les aplica).
 */
function validacionIAPendienteOFallida(documentos) {
  for (const d of documentos) {
    const estado = estadoArchivos[d.input.id];
    if (!estado) continue;
    if (estado.estado === "pendiente") {
      return "Espera a que termine de verificarse el documento «" + d.documento.label + "».";
    }
    if (estado.estado === "esperandoDatos" || estado.estado === "rechazado") {
      return "El documento «" + d.documento.label + "» no pasó la validación: " + estado.motivo;
    }
  }
  return null;
}
