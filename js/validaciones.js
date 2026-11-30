/* ------------------------------------------------------------------------------------- */
/*                                       VALIDACIONES                                    */
/* ------------------------------------------------------------------------------------- */
/* Revisan en el navegador lo mismo que exige el backend, para avisar antes de
   enviar. El backend vuelve a validar todo y su `message` es el que manda. */

const PESOS_DV = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/** Dígito de verificación de la DIAN para un NIT (sólo los dígitos, sin el DV). */
function calcularDV(nit) {
  const digitos = nit.replace(/\D/g, "").split("").reverse();
  const suma = digitos.reduce(function (total, d, i) {
    return total + Number(d) * (PESOS_DV[i] || 0);
  }, 0);
  const residuo = suma % 11;
  return residuo > 1 ? 11 - residuo : residuo;
}

function correoValido(correo) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
}

/** El primer problema de los datos del formulario, { campo, mensaje }, o null si están completos. */
function problemaEnDatos() {
  const valor = function (id) {
    return document.getElementById(id).value.trim();
  };
  const problema = function (campo, mensaje) {
    return { campo: campo, mensaje: mensaje };
  };

  if (!valor("nombreContacto")) return problema("nombreContacto", "Escribe el nombre de contacto.");
  if (!/^\+?[\d\s()-]{7,20}$/.test(valor("telefonoContacto")))
    return problema("telefonoContacto", "Escribe un teléfono de contacto válido.");
  if (!correoValido(valor("emailContacto"))) return problema("emailContacto", "Escribe un correo de contacto válido.");
  if (!valor("t_registro")) return problema("t_registro", "Elige si es inscripción o actualización.");
  if (!valor("t_cliente")) return problema("t_cliente", "Elige el tipo de cliente.");
  if (!valor("division_comercial")) return problema("division_comercial", "Elige la división comercial.");
  if (!valor("nombreContactoProgen")) return problema("nombreContactoProgen", "Elige tu comercial de PROGEN.");

  const exterior = valor("t_cliente") === "Cliente Exterior";
  if (!exterior && !tipoPersona) return problema("segmentoPersona", "Elige si el cliente es persona jurídica o natural.");
  if (!valor("nombreCliente"))
    return problema("nombreCliente", tipoPersona === "natural" ? "Escribe el nombre completo." : "Escribe la razón social.");
  if (!valor("t_sociedad")) return problema("t_sociedad", "Elige el tipo de sociedad.");
  if (!valor("t_empresa")) return problema("t_empresa", "Elige el tipo de empresa.");
  if (!valor("tamano_empresa")) return problema("tamano_empresa", "Elige el tamaño de la empresa.");

  const tipoIdentificacion = valor("t_identificacion");
  if (!tipoIdentificacion) return problema("t_identificacion", "Elige el tipo de identificación.");
  if (tipoIdentificacion === "CC" && !/^\d{5,20}$/.test(valor("cc").replace(/[.\s]/g, ""))) {
    return problema("cc", "Escribe el número de cédula, sólo con números.");
  }
  if (tipoIdentificacion === "NIT") {
    const nit = valor("numeroNIT").replace(/[.\s]/g, "");
    if (!/^\d{5,20}$/.test(nit)) return problema("numeroNIT", "Escribe el NIT sin el dígito de verificación, sólo con números.");
    if (!/^\d$/.test(valor("codigoNIT"))) return problema("codigoNIT", "Escribe el dígito de verificación: un solo número.");
    if (String(calcularDV(nit)) !== valor("codigoNIT")) {
      return problema("codigoNIT", "El dígito de verificación no corresponde al NIT. Revísalo.");
    }
  }

  const condicionPago = condicionPagoElegida();
  if (!condicionPago) return problema("condicionesPago", "Elige si vas a pagar de contado o a crédito.");
  if (condicionPago === "Crédito" && !(Number(valor("cupo_requerido").replace(/[$\s,]/g, "")) > 0)) {
    return problema("cupo_requerido", "Escribe el cupo que necesitas.");
  }
  if (!document.getElementById("aceptaTratamientoDatos").checked) {
    return problema("aceptaTratamientoDatos", "Autoriza el tratamiento de tus datos personales para poder enviar.");
  }
  return null;
}

function validaciones() {
  if (!catalogo) {
    mostrarError("El formulario aún no carga. Recarga la página e intenta de nuevo.");
    return false;
  }
  if (enviando) return false;

  limpiarErroresCampos();
  const problema = problemaEnDatos();
  if (problema) {
    marcarErrorCampo(problema.campo, problema.mensaje);
    mostrarError(problema.mensaje, null, null, problema.campo);
    enfocarCampo(problema.campo);
    return false;
  }

  /* Documentos obligatorios del caso (documentosPorCaso del catálogo) */
  const documentos = documentosDelCaso();
  const sinArchivo = documentos.filter(function (d) {
    return d.requerido && !(d.input.files && d.input.files[0]);
  });
  if (sinArchivo.length) {
    mostrarMensaje(
      "faltan",
      sinArchivo.length === 1
        ? "Falta 1 documento obligatorio para enviar"
        : "Faltan " + sinArchivo.length + " documentos obligatorios para enviar",
      "Adjúntalos en la sección Documentos:",
      sinArchivo.map(function (d) {
        return d.documento.label;
      }),
    );
    marcarFaltantes(
      sinArchivo.map(function (d) {
        return d.documento.id;
      }),
    );
    return false;
  }

  /* Bloqueo por validación con IA pendiente o fallida (muestra el motivo) */
  const mensajeIA = validacionIAPendienteOFallida(documentos);
  if (mensajeIA) {
    mostrarError(mensajeIA);
    return false;
  }

  submitForm();
  return false;
}
