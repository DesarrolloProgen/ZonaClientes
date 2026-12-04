/* ------------------------------------------------------------------------------------- */
/*                                 FUNCIONES ONCHAGE                                     */
/* ------------------------------------------------------------------------------------- */
/* Funciones Onchange para mostrar u ocultar campos según lo que elige el usuario.
   Las opciones y los documentos por caso vienen del catálogo (GET /formulario,
   ver main.js): aquí no hay listas quemadas. */

const PERSONA_NATURAL = "Persona Natural";
const NO_APLICA = "No aplica";
const CONSORCIO = "Consorcio";

/* "juridica" | "natural" | "": lo elige el segmentado "Tipo de persona" (sólo clientes nacionales). */
let tipoPersona = "";

function llenarSelect(select, opciones, textoVacio) {
  select.innerHTML = "";
  const vacia = document.createElement("option");
  vacia.value = "";
  vacia.textContent = textoVacio || "Selecciona una opción";
  vacia.disabled = true;
  // defaultSelected: así form.reset() vuelve a "Selecciona una opción".
  vacia.defaultSelected = true;
  vacia.selected = true;
  select.appendChild(vacia);
  opciones.forEach(function (opcion) {
    const o = document.createElement("option");
    o.value = typeof opcion === "string" ? opcion : opcion.id;
    o.textContent = typeof opcion === "string" ? etiquetaOpcion(opcion) : opcion.nombre;
    select.appendChild(o);
  });
}

/*                   SELECCIONES DEPENDIENDO DEL TIPO DE IDENTIFICACION                  */

function tipoindentificacionOnchange(selected) {
  document.getElementById("cedula").style.display = selected.value == "CC" ? "" : "none";
  document.getElementById("nit").style.display = selected.value == "NIT" ? "" : "none";
  pintarAyudaIdentificacion();
  revalidarDocumentosConReferencia();
}

/*                   SELECCIONES DEPENDIENDO DEL TIPO DE CLIENTE                        */

function tipodeClienteOnchange(selected) {
  const exterior = selected.value == "Cliente Exterior";
  document.getElementById("clienteNacional").style.display = exterior ? "none" : "";
  document.getElementById("clienteExterior").style.display = exterior ? "" : "none";
  llenarSociedades();
}

/*                   SELECCIONES DEPENDIENDO DEL TIPO DE PERSONA                        */

function tipoPersonaOnchange(valor) {
  tipoPersona = valor;
  llenarSociedades();
}

/**
 * Tipos de sociedad según el caso:
 * exterior → sólo "No aplica"; persona natural → sólo "Persona Natural";
 * persona jurídica → los demás. El backend exige estas mismas reglas.
 */
function llenarSociedades() {
  const exterior = document.getElementById("t_cliente").value == "Cliente Exterior";
  const sociedad = document.getElementById("t_sociedad");
  const anterior = sociedad.value;
  let sociedades;
  if (exterior) sociedades = [NO_APLICA];
  else if (tipoPersona === "natural") sociedades = [PERSONA_NATURAL];
  else if (tipoPersona === "juridica")
    sociedades = catalogo.tiposSociedad.filter(function (s) {
      return s !== NO_APLICA && s !== PERSONA_NATURAL;
    });
  else sociedades = [];
  llenarSelect(sociedad, sociedades);
  if (sociedades.length === 1) sociedad.value = sociedades[0];
  else if (sociedades.indexOf(anterior) >= 0) sociedad.value = anterior;
  pintarCamposPersona();
  tipodeSociedadOnchange(sociedad);
}

/*                   SELECCIONES DEPENDIENDO DEL TIPO DE SOCIEDAD                       */

function tipodeSociedadOnchange(selected) {
  const personaNatural = selected.value == PERSONA_NATURAL;
  [
    ["t_empresa", catalogo.tiposEmpresa],
    ["tamano_empresa", catalogo.tamanosEmpresa],
  ].forEach(function (par) {
    const select = document.getElementById(par[0]);
    const anterior = select.value;
    // Persona natural: tipo y tamaño de empresa son "Persona Natural" y no se editan.
    llenarSelect(
      select,
      par[1].filter(function (o) {
        return personaNatural ? o === PERSONA_NATURAL : o !== PERSONA_NATURAL;
      }),
    );
    select.value = personaNatural ? PERSONA_NATURAL : anterior !== PERSONA_NATURAL ? anterior : "";
    if (!select.value) select.selectedIndex = 0;
    select.disabled = personaNatural;
  });
  actualizarDocumentos();
}

/*             CARGUE DE CONTACTOS DEPENDIENDO DE LA DIVISION SELECCIONADA              */

function divisionOnchange(selected) {
  const division = catalogo.divisiones.find(function (d) {
    return d.id === selected.value;
  });
  llenarSelect(document.getElementById("nombreContactoProgen"), division ? division.contactos : []);
}

/*                 CONDICIÓN DE PAGO: CUPO Y DOCUMENTOS DE CRÉDITO                      */

function condicionPagoOnchange() {
  const credito = condicionPagoElegida() === "Crédito";
  document.getElementById("cupo").style.display = credito ? "" : "none";
  if (!credito) document.getElementById("cupo_requerido").value = "";
  actualizarDocumentos();
}

function condicionPagoElegida() {
  const elegido = document.querySelector('input[name="requiere_cupo"]:checked');
  return elegido ? elegido.value : "";
}

/*        DOCUMENTOS REQUERIDOS U OPCIONALES SEGÚN documentosPorCaso DEL CATÁLOGO       */

/** El caso de documentosPorCaso que aplica a lo elegido, o null si falta elegir algo. */
function casoDocumentos() {
  const tipoCliente = document.getElementById("t_cliente").value;
  const tipoSociedad = document.getElementById("t_sociedad").value;
  const condicionPago = condicionPagoElegida();
  if (!tipoCliente || !tipoSociedad || !condicionPago) return null;
  const sociedad =
    tipoCliente === "Cliente Exterior"
      ? NO_APLICA
      : tipoSociedad === PERSONA_NATURAL || tipoSociedad === CONSORCIO
        ? tipoSociedad
        : "Otra";
  return (
    catalogo.documentosPorCaso.find(function (c) {
      return c.tipoCliente === tipoCliente && c.sociedad === sociedad && c.condicionPago === condicionPago;
    }) || null
  );
}

/** El documento del catálogo (copia_rut, ...) al que va un input de archivo. */
function documentoDeCampo(campo) {
  return catalogo.documentos.find(function (d) {
    return d.camposFormulario.indexOf(campo) >= 0;
  });
}

/** Contenedor de documentos del tipo de cliente elegido. */
function seccionDocumentos() {
  const exterior = document.getElementById("t_cliente").value === "Cliente Exterior";
  return document.getElementById(exterior ? "clienteExterior" : "clienteNacional");
}

/** Cliente nacional con tipo de sociedad Consorcio. */
function esConsorcio() {
  return (
    document.getElementById("t_cliente").value !== "Cliente Exterior" &&
    document.getElementById("t_sociedad").value === CONSORCIO
  );
}

/**
 * Una fila adicional (data-extra) es el archivo de otro integrante del
 * consorcio: nunca es obligatoria, basta con el de la primera fila.
 */
function filaRequerida(fila, caso, documento) {
  return !!caso && !!documento && !fila.dataset.extra && caso.requeridos.indexOf(documento.id) >= 0;
}

function actualizarDocumentos() {
  const caso = casoDocumentos();
  const consorcio = esConsorcio();
  const ayuda = document.getElementById("ayudaArchivos");
  ayuda.style.display = caso ? "none" : "";
  ayuda.textContent = "Elige el tipo de cliente, la sociedad y la condición de pago para ver los documentos que debes adjuntar.";

  // Los archivos de otros integrantes sólo aplican a un consorcio.
  if (!consorcio) quitarIntegrantesAdicionales();

  document.querySelectorAll("#archivos .documento").forEach(function (fila) {
    const documento = documentoDeCampo(fila.dataset.campo);
    const requerido = filaRequerida(fila, caso, documento);
    const aplica =
      !!caso && !!documento && (caso.requeridos.indexOf(documento.id) >= 0 || caso.opcionales.indexOf(documento.id) >= 0);
    fila.style.display = aplica ? "" : "none";
    const input = fila.querySelector('input[type="file"]');
    input.required = requerido;
    pintarObligatoriedad(fila, requerido);
    pintarDetalleDocumento(fila, consorcio);
  });

  // "Agregar otro integrante": sólo en consorcio, si el documento se pide y si el
  // backend acepta varios archivos de ese documento (variosArchivos del catálogo).
  document.querySelectorAll("#archivos .doc-agregar").forEach(function (boton) {
    const primera = document.querySelector('#archivos .documento[data-campo="' + boton.dataset.campo + '"]');
    const documento = documentoDeCampo(boton.dataset.campo);
    boton.hidden = !(
      consorcio &&
      primera &&
      primera.style.display !== "none" &&
      documento &&
      documento.variosArchivos === true
    );
  });
  refrescarExpediente();
}

/** Inputs de archivo del caso actual (visibles), con su documento del catálogo. */
function documentosDelCaso() {
  const caso = casoDocumentos();
  if (!caso) return [];
  return Array.from(seccionDocumentos().querySelectorAll(".documento"))
    .filter(function (fila) {
      return fila.style.display !== "none";
    })
    .map(function (fila) {
      const documento = documentoDeCampo(fila.dataset.campo);
      return {
        input: fila.querySelector('input[type="file"]'),
        documento: documento,
        requerido: filaRequerida(fila, caso, documento),
      };
    });
}
