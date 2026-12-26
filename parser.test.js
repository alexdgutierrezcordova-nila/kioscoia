// Ejecutar con: node parser.test.js
const assert = require("node:assert");
const { interpretar } = require("./parser.js");
const venta = (txt, items, total, pago) => {
  const r = interpretar(txt);
  assert.strictEqual(r.tipo, "venta", txt + " -> " + JSON.stringify(r));
  assert.deepStrictEqual(Object.fromEntries(r.items.map(i => [i.id, i.cantidad])), items, txt);
  assert.strictEqual(r.total, total, txt + " total " + r.total);
  assert.strictEqual(r.pago, pago, txt);
};
venta("Vendí 2 aceites y 3 libras de arroz a 8,50 por transferencia", { aceite: 2, arroz: 3 }, 8.5, "transferencia");
venta("vendi dos aceites y tres libras de arroz a ocho dólares con cincuenta por transferencia", { aceite: 2, arroz: 3 }, 8.5, "transferencia");
venta("Vendí dos aceites y tres arroces a ocho cincuenta en efectivo.", { aceite: 2, arroz: 3 }, 8.5, "efectivo");
venta("Vendí 1 leche y 2 atunes en efectivo", { leche: 1, atun: 2 }, 4.1, "efectivo");
venta("vendí una cubeta de huevos con deuna", { huevos: 1 }, 3.8, "qr");
venta("vendí 3 jabones a 0,75 cada uno en efectivo", { jabon: 3 }, 2.25, "efectivo");
venta("Vendí un aceite de 1 litro a $3,50 QR", { aceite: 1 }, 3.5, "qr");
venta("vendí media libra de tomate a 40 centavos en efectivo", { tomate: 0.5 }, 0.4, "efectivo");
venta("vendí 2 fideos", { fideo: 2 }, 1.8, null);
venta("Vendí 2 botellones de agua por transferencia", { agua: 2 }, 5, "transferencia");
venta("vendí un kilo de azúcar y una leche a 2.30 en efectivo", { azucar: 1, leche: 1 }, 2.3, "efectivo");
const tipo = (txt, t) => assert.strictEqual(interpretar(txt).tipo, t, txt + " -> " + interpretar(txt).tipo);
tipo("¿Cuánto vendí y gané hoy?", "cierre"); tipo("cuánto vendí hoy", "cierre"); tipo("cerrar caja", "cierre");
tipo("¿Cuánto aceite me queda?", "stock"); tipo("¿Qué se está acabando?", "stock");
tipo("Llegaron 12 aceites", "entrada"); tipo("Anota 12 aceites para mañana", "anotar"); tipo("lista de compras", "lista");
tipo("en efectivo", "pago"); tipo("vendí 2 galletas", "desconocido"); tipo("deshacer", "deshacer"); tipo("hola", "ayuda"); tipo("asdf", "nada");
assert.strictEqual(interpretar("Anota 12 aceites").items[0].cantidad, 12);
console.log("OK: todas las pruebas del intérprete pasaron");
