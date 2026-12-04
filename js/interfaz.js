/* ------------------------------------------------------------------------------------- */
/*                         PRESENTACIÓN (diseño PROGEN, css/progen.css)                  */
/* ------------------------------------------------------------------------------------- */
/*
  Sólo pinta: selectores segmentados, el paso a paso, estado de cada
  documento, avisos, errores por campo y la vista de consulta. La lógica del
  envío, del caso y de la validación con IA sigue en main.js, onchange.js y
  validacionDocumentos.js.
*/

/* -------------------------  Dentro de un iframe del sitio web  ------------------- */
/*
  El formulario se muestra en un iframe de la página web. scrollIntoView() y
  focus() sin preventScroll también desplazan la página que lo contiene, así
  que todo el desplazamiento se hace con window.scrollTo, que sólo mueve este
  documento.
*/

const EMBEBIDO = (function () {
  try {
    return window.self !== window.top;
  } catch (error) {
    return true;
  }
})();

function comportamientoScroll() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/** Desplaza sólo este documento para mostrar `el`: "centro" lo centra; si no, lo justo para que se vea. */
function desplazarA(el, donde) {
  const r = el.getBoundingClientRect();
  const alto = window.innerHeight || document.documentElement.clientHeight;
  let top;
  if (donde === "centro") {
    top = window.pageYOffset + r.top - Math.max(16, (alto - r.height) / 2);
  } else {
    if (r.top >= 0 && r.bottom <= alto) return;
    top = r.top < 0 || r.height > alto ? window.pageYOffset + r.top - 16 : window.pageYOffset + r.bottom - alto + 16;
  }
  window.scrollTo({ top: Math.max(0, top), behavior: comportamientoScroll() });
}

/** Enfoca sin que el navegador desplace la página que contiene el iframe. */
function enfocar(el) {
  el.focus({ preventScroll: true });
}

/* "Sigue bajando": en el iframe el botón de enviar y los avisos quedan fuera de la vista. */
function bajarUnPoco() {
  const alto = window.innerHeight || document.documentElement.clientHeight;
  window.scrollBy({ top: Math.round(alto * 0.8), behavior: comportamientoScroll() });
}

function configurarIndicadorScroll() {
  const indicador = document.getElementById("indicadorScroll");
  if (!indicador || !EMBEBIDO) return;
  function actualizar() {
    const doc = document.documentElement;
    const falta = doc.scrollHeight - window.pageYOffset - window.innerHeight;
    indicador.hidden = falta <= 40;
  }
  window.addEventListener("scroll", actualizar, { passive: true });
  window.addEventListener("resize", actualizar);
  if (window.ResizeObserver) new ResizeObserver(actualizar).observe(document.body);
  else setInterval(actualizar, 800);
  actualizar();
}

/* ----------------------------------  Íconos  ------------------------------------- */

const TRAZOS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"></path>',
  escudo: '<path d="M12 2.5l8 3.2v5.6c0 5-3.3 9.2-8 10.7-4.7-1.5-8-5.7-8-10.7V5.7z"></path>',
  escudoCheck:
    '<path d="M12 2.5l8 3.2v5.6c0 5-3.3 9.2-8 10.7-4.7-1.5-8-5.7-8-10.7V5.7z"></path><path d="M8.5 12l2.5 2.5 4.5-4.5"></path>',
  x: '<circle cx="12" cy="12" r="9"></circle><path d="M9 9l6 6M15 9l-6 6"></path>',
  alerta: '<path d="M12 3.5L2.5 20h19z"></path><path d="M12 10v4.5M12 17.5v.01"></path>',
  reloj: '<circle cx="12" cy="12" r="9"></circle><path d="M12 7.5V12l3 2"></path>',
};

function icono(nombre, tamano) {
  const t = tamano || 22;
  return (
    '<svg aria-hidden="true" focusable="false" width="' +
    t +
    '" height="' +
    t +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    TRAZOS[nombre] +
    "</svg>"
  );
}

function giro() {
  return '<span class="giro" aria-hidden="true"></span>';
}

/** Crea un elemento con clase y texto (el texto nunca se interpreta como HTML). */
function elemento(etiqueta, clase, texto) {
  const el = document.createElement(etiqueta);
  if (clase) el.className = clase;
  if (texto !== undefined && texto !== null) el.textContent = texto;
  return el;
}

/* ---------------------------  Textos de las opciones  ----------------------------- */

/** Cómo se muestra un valor del catálogo. El valor que se envía no cambia. */
const ETIQUETAS_OPCION = {
  "Cliente Nacional": "Nacional",
  "Cliente Exterior": "Exterior",
  CC: "Cédula de ciudadanía",
};

function etiquetaOpcion(valor) {
  return ETIQUETAS_OPCION[valor] || valor;
}

/* ----------------------------  Selector segmentado  ------------------------------- */
/*
  Los botones alimentan el <select> oculto que ya lee el JS (t_registro,
  t_cliente, consultaTipoIdentificacion) y disparan su "change", así los
  onchange de siempre siguen funcionando.
*/

function pintarSegmentado(select) {
  const grupo = document.querySelector('[data-segmento-de="' + select.id + '"]');
  if (!grupo) return;
  grupo.innerHTML = "";
  Array.from(select.options).forEach(function (opcion) {
    if (!opcion.value) return;
    const boton = elemento("button", "opt", opcion.textContent);
    boton.type = "button";
    boton.dataset.valor = opcion.value;
    boton.setAttribute("aria-pressed", String(select.value === opcion.value));
    boton.addEventListener("click", function () {
      limpiarErrorCampo(select.id);
      if (select.value === opcion.value) return;
      select.value = opcion.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    grupo.appendChild(boton);
  });
}

function sincronizarSegmentado(select) {
  const grupo = document.querySelector('[data-segmento-de="' + select.id + '"]');
  if (!grupo) return;
  grupo.querySelectorAll(".opt").forEach(function (boton) {
    boton.setAttribute("aria-pressed", String(boton.dataset.valor === select.value));
  });
}

function configurarSegmentados() {
  document.querySelectorAll("[data-segmento-de]").forEach(function (grupo) {
    const select = document.getElementById(grupo.dataset.segmentoDe);
    // llenarSelect() reemplaza las opciones: se vuelven a pintar los botones.
    new MutationObserver(function () {
      pintarSegmentado(select);
    }).observe(select, { childList: true });
    select.addEventListener("change", function () {
      sincronizarSegmentado(select);
    });
    pintarSegmentado(select);
  });

  document.querySelectorAll("#segmentoPersona .opt").forEach(function (boton) {
    boton.addEventListener("click", function () {
      limpiarErrorCampo("segmentoPersona");
      tipoPersonaOnchange(boton.dataset.persona);
    });
  });

  // form.reset() no dispara "change": se sincroniza después de que el navegador restablece.
  ["formulario", "formularioConsulta"].forEach(function (id) {
    document.getElementById(id).addEventListener("reset", function () {
      setTimeout(function () {
        document.querySelectorAll("[data-segmento-de]").forEach(function (grupo) {
          sincronizarSegmentado(document.getElementById(grupo.dataset.segmentoDe));
        });
        limpiarErroresCampos();
        refrescarExpediente();
        if (id === "formulario") irAPaso(0, false);
      });
    });
  });
}

/* -----------------------  Datos del cliente según el caso  ------------------------ */

/** Muestra los campos de persona jurídica, natural o del exterior. */
function pintarCamposPersona() {
  const tipoCliente = document.getElementById("t_cliente").value;
  const exterior = tipoCliente === "Cliente Exterior";
  const natural = !exterior && tipoPersona === "natural";
  const juridica = exterior || tipoPersona === "juridica";

  document.getElementById("filaPersona").style.display = exterior ? "none" : "";
  document.querySelectorAll("#segmentoPersona .opt").forEach(function (boton) {
    boton.setAttribute("aria-pressed", String(!exterior && boton.dataset.persona === tipoPersona));
  });

  document.getElementById("etiquetaNombreCliente").textContent = natural ? "Nombre completo" : "Razón social";

  ["tipo_sociedad", "filaTipoEmpresa", "filaTamanoEmpresa"].forEach(function (id) {
    document.getElementById(id).style.display = juridica ? "" : "none";
  });
  document.getElementById("filaPersonaNatural").style.display = natural ? "" : "none";

  // Para el exterior la sociedad es "No aplica": se muestra en sólo lectura.
  const sociedad = document.getElementById("t_sociedad");
  sociedad.hidden = exterior;
  document.getElementById("sociedadNoAplica").hidden = !exterior;
  const etiquetaSociedad = document.getElementById("etiquetaSociedad");
  if (exterior) etiquetaSociedad.removeAttribute("for");
  else etiquetaSociedad.htmlFor = "t_sociedad";

  // Enlaces a los formularios del exterior, sólo si están configurados.
  const formatos = typeof FORMATOS_EXTERIOR !== "undefined" ? FORMATOS_EXTERIOR : {};
  document.getElementById("formatosExterior").hidden = !(exterior && formatos.es && formatos.en);
  if (formatos.es) document.getElementById("formatoExteriorEs").href = formatos.es;
  if (formatos.en) document.getElementById("formatoExteriorEn").href = formatos.en;
}

function pintarAyudaIdentificacion() {
  const tipo = document.getElementById("t_identificacion").value;
  document.getElementById("ayudaIdentificacion").textContent =
    tipo === "NIT"
      ? "Escribe el NIT sin el dígito de verificación y pon el DV aparte. Lo comprobamos con el algoritmo de la DIAN."
      : tipo
        ? "Este documento no lleva dígito de verificación."
        : "Elige el tipo de identificación para escribir el número.";
}

/* -----------------------------  Filas de documentos  ------------------------------ */

/** Lo que revisa la IA en cada tipo (validacion-documentos/documentos.catalog.ts). */
function requisitoIA(documento) {
  const tipoId = document.getElementById("t_identificacion").value;
  switch (documento.tipoValidacion) {
    case "rut":
      return (
        "que tenga " + (tipoId === "CC" ? "la cédula" : "el NIT") + " que escribiste y no tenga más de 90 días."
      );
    case "cedulaRepresentante":
    case "cedula":
      return tipoId === "CC" ? "que tenga el número de cédula que escribiste." : "que el número se lea bien.";
    case "formatoFVYS024":
    case "formulario":
      return "que esté diligenciado y firmado por completo.";
    case "camaraComercio":
      return "que no tenga más de 90 días de expedido.";
    case "referenciaComercial":
      return "que no tenga más de 90 días.";
    case "certificacionBancaria":
      // Al consorcio se le piden 60 días, pero la IA revisa 90: no se promete lo que no revisa.
      return esConsorcio() ? "que se lea su fecha de expedición." : "que no tenga más de 90 días.";
    default:
      return "que sea el documento que pedimos y se lea bien.";
  }
}

/** Nombre (del catálogo), formatos y requisito de IA de cada fila; se llama al cargar el catálogo. */
function prepararFilasDocumentos() {
  const mb = Math.round(catalogo.adjuntos.tamanoMaximoBytes / 1048576);
  document.getElementById("ayudaFormatos").textContent =
    "Hasta " + mb + " MB cada uno: PDF, imagen, Word o Excel. Los que revisamos al momento solo aceptan PDF o imagen.";

  document.querySelectorAll("#archivos .documento").forEach(prepararFila);
  pintarRequisitosIA();
}

/** Prepara una fila de documento: también las que se agregan para otro integrante. */
function prepararFila(fila) {
  const mb = Math.round(catalogo.adjuntos.tamanoMaximoBytes / 1048576);
  const input = fila.querySelector('input[type="file"]');
  const documento = documentoDeCampo(fila.dataset.campo);
  if (!documento) return;

  fila.querySelector(".doc-nombre").textContent = documento.label;

  const formatos = elemento(
    "p",
    "ayuda doc-formatos",
    (documento.tipoValidacion ? "PDF o imagen" : "PDF, imagen, Word o Excel") + ", hasta " + mb + " MB.",
  );
  formatos.id = "formatos-" + input.id;
  input.parentElement.appendChild(formatos);

  const resultado = elemento("div", "doc-resultado");
  resultado.hidden = true;
  input.parentElement.after(resultado);

  const describe = [formatos.id, fila.lastElementChild.id];
  if (documento.tipoValidacion) {
    const ia = elemento("p", "ayuda doc-ia");
    ia.id = "ia-" + input.id;
    ia.innerHTML = icono("escudo", 16);
    ia.appendChild(elemento("span"));
    fila.querySelector(".doc-info").appendChild(ia);
    describe.unshift(ia.id);
  }
  input.setAttribute("aria-describedby", describe.join(" "));
}

function pintarRequisitosIA() {
  document.querySelectorAll("#archivos .doc-ia").forEach(function (ia) {
    const fila = ia.closest(".documento");
    ia.lastElementChild.textContent = "Lo revisamos al elegirlo: " + requisitoIA(documentoDeCampo(fila.dataset.campo));
  });
}

/** Detalle de lo que se pide: el de consorcio (data-consorcio) o el general. */
function pintarDetalleDocumento(fila, consorcio) {
  const detalle = fila.querySelector(".doc-detalle");
  if (detalle && detalle.dataset.consorcio) {
    if (detalle.dataset.general === undefined) detalle.dataset.general = detalle.textContent;
    detalle.textContent = consorcio ? detalle.dataset.consorcio : detalle.dataset.general;
  }
}

/** Numera las filas de un documento por integrante: la primera queda con el nombre del catálogo. */
function numerarIntegrantes(campo) {
  const documento = documentoDeCampo(campo);
  if (!documento) return;
  document.querySelectorAll('#archivos .documento[data-campo="' + campo + '"]').forEach(function (fila, i) {
    fila.querySelector(".doc-nombre").textContent = documento.label + (i ? " · integrante " + (i + 1) : "");
  });
}

/** Chip Obligatorio / Opcional de una fila (lo decide actualizarDocumentos). */
function pintarObligatoriedad(fila, requerido) {
  const chip = fila.querySelector(".obligatoriedad");
  chip.textContent = requerido ? "Obligatorio" : "Opcional";
  chip.classList.toggle("chip-obligatorio", requerido);
  chip.classList.toggle("chip-opcional", !requerido);
}

/** Botón para dejar el documento sin archivo (validacionDocumentos.js, quitarArchivo). */
function botonQuitarArchivo(input, documento) {
  const quitar = elemento("button", "boton-terciario", "Quitar archivo");
  quitar.type = "button";
  quitar.setAttribute("aria-label", "Quitar el archivo de " + documento.label);
  quitar.addEventListener("click", function () {
    quitarArchivo(input);
  });
  return quitar;
}

/**
 * Pinta el estado de un documento según estadoArchivos: aprobado o listo en
 * lugar del input; revisando; esperando datos; o la caja roja con el motivo.
 * Con archivo elegido, siempre se puede quitar.
 */
function pintarEstadoDocumento(input, mensaje) {
  const fila = input.closest(".documento");
  const archivo = fila.querySelector(".doc-archivo");
  const resultado = fila.querySelector(".doc-resultado");
  const debajo = fila.lastElementChild;
  const estado = estadoArchivos[input.id];
  const documento = documentoDeCampo(input.name);
  const nombre = estado && estado.archivo ? estado.archivo.name : "";

  debajo.innerHTML = "";
  if (resultado) {
    resultado.innerHTML = "";
    resultado.hidden = true;
  }
  archivo.hidden = false;
  fila.classList.remove("doc-falta");
  if (!estado) return;

  if ((estado.estado === "valido" || estado.estado === "listo") && resultado) {
    const tenia = document.activeElement === input;
    const linea = elemento("div", "estado estado-ok");
    linea.innerHTML = icono(estado.estado === "valido" ? "escudoCheck" : "check");
    const texto = elemento("span", "estado-texto");
    texto.appendChild(elemento("strong", null, estado.estado === "valido" ? "Aprobado" : "Listo"));
    texto.append(" " + nombre);
    linea.appendChild(texto);
    const cambiar = elemento("button", "boton-terciario", "Cambiar archivo");
    cambiar.type = "button";
    cambiar.setAttribute("aria-label", "Cambiar archivo de " + documento.label);
    cambiar.addEventListener("click", function () {
      input.click();
    });
    const acciones = elemento("div", "estado-acciones");
    acciones.append(cambiar, botonQuitarArchivo(input, documento));
    resultado.append(linea, acciones);
    resultado.hidden = false;
    archivo.hidden = true;
    if (tenia) enfocar(cambiar);
    return;
  }

  if (estado.estado === "pendiente") {
    const linea = elemento("div", "estado estado-revisando");
    linea.setAttribute("role", "status");
    linea.innerHTML = giro();
    const texto = elemento("span", "estado-texto");
    texto.appendChild(elemento("strong", null, "Verificando con IA…"));
    texto.append(" " + nombre);
    linea.appendChild(texto);
    debajo.append(linea, botonQuitarArchivo(input, documento));
    return;
  }

  if (estado.estado === "esperandoDatos") {
    const linea = elemento("div", "estado estado-espera");
    linea.innerHTML = icono("reloj");
    linea.appendChild(elemento("span", "estado-texto", mensaje || estado.motivo));
    debajo.append(linea, botonQuitarArchivo(input, documento));
    return;
  }

  if (estado.estado === "rechazado") {
    const caja = elemento("div", "caja-error");
    caja.setAttribute("role", "alert");
    caja.appendChild(elemento("strong", null, documento.tipoValidacion ? "No pasó la revisión." : "No podemos usar este archivo."));
    caja.append(" " + (mensaje || estado.motivo || ""));
    debajo.append(caja, botonQuitarArchivo(input, documento));
  }
}

/** 409 con details.faltantes: marca las filas de los documentos que faltan. */
function marcarFaltantes(ids) {
  const indiceDocumentos = pasos().indexOf(document.getElementById("archivos").closest(".paso"));
  if (indiceDocumentos >= 0 && pasoIndice !== indiceDocumentos) irAPaso(indiceDocumentos, false);
  documentosDelCaso().forEach(function (d) {
    if (ids.indexOf(d.documento.id) < 0) return;
    const fila = d.input.closest(".documento");
    const debajo = fila.lastElementChild;
    debajo.innerHTML = "";
    const caja = elemento("div", "caja-aviso", "Falta este documento para poder enviar.");
    debajo.appendChild(caja);
    fila.classList.add("doc-falta");
  });
}

/* ------------------------------  Bloqueo del envío  ------------------------------- */

/** Primer documento del caso que bloquea el envío por la revisión con IA, con el texto que lo explica. */
function bloqueoPorDocumentos(documentos) {
  for (const d of documentos) {
    const estado = estadoArchivos[d.input.id];
    if (!estado) continue;
    if (estado.estado === "rechazado") return "Corrige «" + d.documento.label + "» para poder enviar.";
    if (estado.estado === "esperandoDatos")
      return "Escribe el número de identificación para revisar «" + d.documento.label + "».";
    if (estado.estado === "pendiente") return "Espera a que terminemos de revisar «" + d.documento.label + "».";
  }
  return null;
}

/** Habilita o bloquea el botón de envío según los documentos del caso. */
function refrescarExpediente() {
  if (typeof catalogo === "undefined" || !catalogo) return;

  // Un documento rechazado (o sin revisar) bloquea el envío.
  const bloqueo = bloqueoPorDocumentos(documentosDelCaso());
  // Es una región aria-live: sólo se escribe si cambia, para no repetir el anuncio en cada tecla.
  const textoBloqueo = document.getElementById("bloqueoEnvio");
  if (textoBloqueo.textContent !== (bloqueo || "")) textoBloqueo.textContent = bloqueo || "";
  document.getElementById("boton").disabled = !!bloqueo || (typeof enviando !== "undefined" && enviando);

  pintarRequisitosIA();
}

/* ---------------------------------  Paso a paso  ---------------------------------- */
/*
  Cada .paso es un paso (el último agrupa documentos, autorización y envío).
  "Siguiente" revisa sólo lo del paso actual (problemaEnDatos sigue el orden
  de los pasos); los documentos y la autorización los revisa validaciones().
*/

let pasoIndice = 0;

function pasos() {
  return Array.from(document.querySelectorAll("#formulario .paso"));
}

/** Índice del paso que contiene el campo `id`, o -1. */
function pasoDeCampo(id) {
  const destino = destinoDeCampo(id);
  const paso = destino && destino.closest(".paso");
  return paso ? pasos().indexOf(paso) : -1;
}

function tituloDePaso(paso) {
  return paso.dataset.titulo || paso.querySelector("legend").textContent.replace(/^\d+/, "").trim();
}

function pintarIndicadorPasos(lista) {
  const indicador = document.getElementById("pasosLista");
  indicador.innerHTML = "";
  lista.forEach(function (paso, i) {
    const estado = i === pasoIndice ? " pasos-item--actual" : i < pasoIndice ? " pasos-item--hecho" : "";
    const item = elemento("li", "pasos-item" + estado);
    if (i === pasoIndice) item.setAttribute("aria-current", "step");
    const numero = elemento("span", "pasos-item-numero", String(i + 1));
    numero.setAttribute("aria-hidden", "true");
    item.appendChild(numero);
    item.appendChild(elemento("span", "pasos-item-nombre", tituloDePaso(paso)));
    indicador.appendChild(item);
  });
}

function irAPaso(indice, enfocarPaso) {
  const lista = pasos();
  pasoIndice = Math.max(0, Math.min(indice, lista.length - 1));
  lista.forEach(function (paso, i) {
    paso.hidden = i !== pasoIndice;
  });
  const ultimo = pasoIndice === lista.length - 1;
  document.getElementById("pasoAnterior").hidden = pasoIndice === 0;
  document.getElementById("pasoSiguiente").hidden = ultimo;
  const paso = lista[pasoIndice];
  const titulo = tituloDePaso(paso);
  document.getElementById("pasoActual").textContent =
    "Paso " + (pasoIndice + 1) + " de " + lista.length + ": " + titulo;
  pintarIndicadorPasos(lista);
  /* La botonera va al final de la tarjeta del paso (en el grupo, en su última tarjeta) */
  const tarjetas = paso.matches("fieldset") ? [paso] : paso.querySelectorAll("fieldset.seccion");
  tarjetas[tarjetas.length - 1].appendChild(document.querySelector(".pasos-nav"));
  if (enfocarPaso) {
    window.scrollTo({ top: 0, behavior: comportamientoScroll() });
    enfocar(lista[pasoIndice]);
  }
}

function limpiarAviso() {
  const aviso = document.getElementById("avisoEnvio");
  aviso.innerHTML = "";
  delete aviso.dataset.campo;
}

/** Revisa el paso actual; si algo falta, lo marca y devuelve false. */
function pasoValido() {
  limpiarErroresCampos();

  const problema = problemaEnDatos();
  if (problema && pasoDeCampo(problema.campo) <= pasoIndice && pasoDeCampo(problema.campo) >= 0) {
    marcarErrorCampo(problema.campo, problema.mensaje);
    enfocarCampo(problema.campo);
    return false;
  }
  return true;
}

function pasoSiguiente() {
  limpiarAviso();
  if (!pasoValido()) return;
  irAPaso(pasoIndice + 1, true);
}

function pasoAnterior() {
  limpiarAviso();
  limpiarErroresCampos();
  irAPaso(pasoIndice - 1, true);
}

function configurarPasos() {
  pasos().forEach(function (paso) {
    paso.tabIndex = -1;
  });
  /*
    Sin onclick en el HTML: dentro del <form>, el nombre "pasoSiguiente" de un
    onclick apunta al botón con ese id, no a la función.
  */
  document.getElementById("pasoSiguiente").addEventListener("click", pasoSiguiente);
  document.getElementById("pasoAnterior").addEventListener("click", pasoAnterior);
  irAPaso(0, false);
}

/* ------------------------------------  Avisos  ------------------------------------ */

/**
 * Aviso bajo el botón de envío. tipo: cargando | exito | error | faltan.
 * `campo`: si el aviso es por un campo, se quita cuando la persona corrige ese campo.
 */
function pintarAviso(tipo, titulo, texto, lista, campo) {
  const contenedor = document.getElementById("avisoEnvio");
  contenedor.innerHTML = "";
  if (campo) contenedor.dataset.campo = campo;
  else delete contenedor.dataset.campo;
  const aviso = elemento("div", "aviso aviso-" + tipo);
  if (tipo === "error" || tipo === "faltan") aviso.setAttribute("role", "alert");
  aviso.innerHTML =
    tipo === "cargando" ? giro() : icono(tipo === "exito" ? "check" : tipo === "faltan" ? "alerta" : "x");
  const cuerpo = elemento("div");
  if (titulo) cuerpo.appendChild(elemento("p", "aviso-titulo", titulo));
  if (texto) cuerpo.appendChild(elemento("p", null, texto));
  if (lista && lista.length) {
    const ul = elemento("ul");
    lista.forEach(function (item) {
      ul.appendChild(elemento("li", null, item));
    });
    cuerpo.appendChild(ul);
  }
  aviso.appendChild(cuerpo);
  contenedor.appendChild(aviso);
  if (tipo !== "cargando") desplazarA(aviso);
}

/* -------------------------------  Errores por campo  ------------------------------ */

/** El elemento junto al que se muestra el error de un campo (los segmentados, en su grupo). */
function destinoDeCampo(id) {
  const grupo = document.querySelector('[data-segmento-de="' + id + '"]');
  return grupo || document.getElementById(id);
}

function marcarErrorCampo(id, mensaje) {
  const destino = destinoDeCampo(id);
  if (!destino) return;
  const campo = destino.closest(".campo") || destino.parentElement;
  limpiarErrorCampo(id);
  const error = elemento("p", "error-campo");
  error.id = "error-" + id;
  error.innerHTML = icono("x", 16);
  error.appendChild(elemento("span", null, mensaje));
  campo.appendChild(error);
  destino.setAttribute("aria-invalid", "true");
  const describe = (destino.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
  describe.push(error.id);
  destino.setAttribute("aria-describedby", describe.join(" "));
}

function limpiarErrorCampo(id) {
  const aviso = document.getElementById("avisoEnvio");
  if (aviso.dataset.campo === id) {
    aviso.innerHTML = "";
    delete aviso.dataset.campo;
  }
  const destino = destinoDeCampo(id);
  const error = document.getElementById("error-" + id);
  if (error) error.remove();
  if (!destino) return;
  destino.removeAttribute("aria-invalid");
  const describe = (destino.getAttribute("aria-describedby") || "").split(" ").filter(function (x) {
    return x && x !== "error-" + id;
  });
  if (describe.length) destino.setAttribute("aria-describedby", describe.join(" "));
  else destino.removeAttribute("aria-describedby");
}

function limpiarErroresCampos() {
  document.querySelectorAll(".error-campo").forEach(function (error) {
    limpiarErrorCampo(error.id.replace(/^error-/, ""));
  });
}

/** Lleva el foco al campo con error (en un segmentado, a su primer botón). */
function enfocarCampo(id) {
  const destino = destinoDeCampo(id);
  if (!destino) return;
  const paso = pasoDeCampo(id);
  if (paso >= 0 && paso !== pasoIndice) irAPaso(paso, false);
  const foco = destino.matches("input, select, textarea, button")
    ? destino
    : destino.querySelector("input, select, button");
  if (foco) {
    enfocar(foco);
    desplazarA(destino, "centro");
  }
}

/* -----------------------------  Vistas: registro / consulta  ---------------------- */

function mostrarVista() {
  const consulta = location.hash === "#consulta";
  document.getElementById("vistaRegistro").hidden = consulta;
  document.getElementById("vistaConsulta").hidden = !consulta;
  document.title = consulta ? "Consultar estado de solicitud de cliente PROGEN" : "Registro de clientes PROGEN";
}

function pintarRespuestaConsulta(mensaje) {
  document.getElementById("pestanaRespuesta").textContent = "Consulta enviada";
  if (mensaje) document.getElementById("respuestaTexto").textContent = mensaje;
}

function pintarErrorConsulta(mensaje) {
  const resultado = document.getElementById("resultadoConsulta");
  resultado.innerHTML = "";
  if (!mensaje) return;
  const aviso = elemento("div", "aviso aviso-error");
  aviso.setAttribute("role", "alert");
  aviso.innerHTML = icono("x");
  aviso.appendChild(elemento("p", null, mensaje));
  resultado.appendChild(aviso);
}

/* -------------------------------------  Inicio  ----------------------------------- */

document.addEventListener("DOMContentLoaded", function () {
  configurarSegmentados();
  configurarPasos();
  configurarIndicadorScroll();
  mostrarVista();
  window.addEventListener("hashchange", function () {
    mostrarVista();
    window.scrollTo(0, 0);
    if (location.hash === "#consulta") enfocar(document.querySelector("#vistaConsulta h1"));
    else irAPaso(pasoIndice, true);
  });

  const formulario = document.getElementById("formulario");
  ["change", "input"].forEach(function (evento) {
    formulario.addEventListener(evento, function (e) {
      if (e.target.id) limpiarErrorCampo(e.target.id);
      if (e.target.name === "requiere_cupo") limpiarErrorCampo("condicionesPago");
      refrescarExpediente();
    });
  });
});
