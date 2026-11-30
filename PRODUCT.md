# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mixed: personal administrativo o contable de empresas clientes y comerciales de PROGEN que lo llenan a nombre del
cliente. Entran tanto desde computador (con los PDFs a mano) como desde celular (por un enlace del comercial).

## Product Purpose

Zona Clientes es el formulario público con el que un cliente solicita su inscripción o actualización como cliente de
PROGEN, adjunta los documentos que exige su caso y consulta el estado de su solicitud. Éxito: una solicitud completa,
con documentos válidos, enviada en el primer intento.

## Positioning

Los documentos se validan con IA en el momento de subirlos (RUT contra el NIT, cédula contra el número del
representante); un documento rechazado muestra el motivo y bloquea el envío antes de que llegue a revisión manual.

## Operating Context

- Divisiones comerciales, tipos, comerciales y documentos por caso llegan del backend (`GET /formulario`); nada está fijo
  en el HTML.
- Los documentos exigidos cambian según cliente nacional/exterior, tipo de sociedad (Consorcio pide acta), persona natural
  y condición de pago.
- NIT sin DV con DV en su propio campo, verificado con el algoritmo de la DIAN. Crédito exige cupo.
- Consulta de estado: la respuesta es siempre la misma; el estado llega sólo al correo registrado.

## Capabilities and Constraints

- Stack: HTML estático + jQuery + Bootstrap 4, sin build, desplegado en Azure Static Web Apps. Las funciones y los IDs que
  usa `js/` deben mantenerse.
- Archivos de hasta 10 MB; PDF, imagen, Word o Excel; los que llevan validación IA, sólo PDF o imagen.
- Errores del backend (409, 400, 429) se muestran con su `message`.
- Campo trampa `sitioWeb` para bots y autorización de tratamiento de datos obligatoria.

## Brand Commitments

Ninguna marca vinculante: el rediseño puede definir el look (confirmado por el usuario, 2026-11-30).

## Evidence on Hand

No hay logo, fotos ni testimonios en el repo. No inventar cifras ni claims de PROGEN.

## Product Principles

1. Decir exactamente qué documento falta y por qué, antes de enviar.
2. Pedir sólo lo que el caso del cliente exige.
3. Funcionar igual de bien en celular que en escritorio.
4. Lenguaje claro en español de Colombia, sin jerga interna.

## Accessibility & Inclusion

Labels visibles en todos los campos, errores asociados al campo, navegable con teclado (WCAG 2.1 AA como meta).
