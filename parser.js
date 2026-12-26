/* KioscoIA: intérprete de mensajes en lenguaje cotidiano.
   Funciona con reglas (sin IA externa) para que la demostración corra en el navegador. */
(function (root) {
  "use strict";

  // Precios, costos y existencias de ejemplo.
  var CATALOGO = [
    { id: "aceite", nombre: "Aceite 1 L",      alias: "aceites?",            precio: 3.5,  costo: 2.9,  stock: 5,  minimo: 4, pedido: 12 },
    { id: "leche",  nombre: "Leche entera 1 L", alias: "leches?(?: enteras?)?", precio: 1.1,  costo: 0.9,  stock: 9,  minimo: 5, pedido: 10 },
    { id: "arroz",  nombre: "Arroz (lb)",      alias: "arroz|arroces",       precio: 0.5,  costo: 0.4,  stock: 30, minimo: 10, pedido: 50 },
    { id: "azucar", nombre: "Azúcar (kg)",     alias: "azucar(?:es)?",       precio: 1.2,  costo: 1.0,  stock: 7,  minimo: 5, pedido: 20 },
    { id: "tomate", nombre: "Tomate riñón (lb)", alias: "tomates?(?: rinon)?", precio: 0.8, costo: 0.55, stock: 12, minimo: 4, pedido: 15 },
    { id: "huevos", nombre: "Huevos (cubeta)", alias: "cubetas? de huevos?|huevos?|cubetas?", precio: 3.8, costo: 3.2, stock: 14, minimo: 4, pedido: 10 },
    { id: "atun",   nombre: "Atún en lata",    alias: "atun(?:es)?",         precio: 1.5,  costo: 1.15, stock: 18, minimo: 6, pedido: 24 },
    { id: "fideo",  nombre: "Fideo tallarín",  alias: "fideos?(?: tallarin(?:es)?)?|tallarin(?:es)?", precio: 0.9, costo: 0.65, stock: 15, minimo: 5, pedido: 20 },
    { id: "jabon",  nombre: "Jabón en barra",  alias: "jabon(?:es)?",        precio: 0.75, costo: 0.5,  stock: 12, minimo: 4, pedido: 12 },
    { id: "agua",   nombre: "Botellón de agua", alias: "botellon(?:es)?(?: de aguas?)?|aguas?", precio: 2.5, costo: 1.75, stock: 9, minimo: 3, pedido: 10 }
  ];

  var NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9,
    diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
    diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
    veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100 };
  var UNIDAD = "(?:libras?|lbs?|kilos?|kg|litros?|lts?|unidades|unidad|latas?|fundas?|botellas?|barras?|paquetes?)";

  function normalizar(t) {
    t = String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    t = t.replace(/(\d),(\d)/g, "$1.$2").replace(/\$/g, " ").replace(/[¿?¡!;:"«»]/g, " ").replace(/[.,](?!\d)/g, " ");
    t = t.replace(/\bmedia docena( de)?\b/g, "6").replace(/\b(?:una )?docena( de)?\b/g, "12");
    t = t.replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa) y (un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/g,
      function (_, a, b) { return NUM[a] + NUM[b]; });
    t = t.replace(/\b[a-z]+\b/g, function (w) { return Object.prototype.hasOwnProperty.call(NUM, w) ? NUM[w] : w; });
    t = t.replace(/\bmedi[ao] (?=(?:libra|kilo|litro)\b)/g, "0.5 ");
    // "8 dolares con 50 centavos", "8 con 50", "8 50"
    t = t.replace(/\b(\d+)(?: dolares?)? con (\d{1,2})(?: centavos?| ctvs)?\b/g, function (_, a, b) { return a + "." + (b.length === 1 ? "0" + b : b); });
    t = t.replace(/\b(\d{1,3}) (\d{2})(?= |$)(?! ?(?:libras?|kilos?|de)\b)/g, "$1.$2");
    t = t.replace(/\b(\d{1,2}) (?:centavos|ctvs)\b/g, function (_, a) { return String(+a / 100); });
    return t.replace(/\s+/g, " ").trim();
  }

  function extraerProductos(t) {
    var items = [], resto = t;
    CATALOGO.forEach(function (p) {
      var re = new RegExp("(?:\\b(\\d+(?:\\.\\d+)?) ?x? ?(?:" + UNIDAD + " )?(?:de )?)?\\b(?:" + p.alias + ")\\b" +
        "(?: (?:de )?1 ?(?:litros?|lts?|l|kilos?|kg|libras?|lb)\\b)?(?: x ?(\\d+))?", "g");
      resto = resto.replace(re, function (_, antes, despues) {
        var n = parseFloat(antes || despues || "1");
        var ya = items.filter(function (i) { return i.id === p.id; })[0];
        if (ya) ya.cantidad += n; else items.push({ id: p.id, cantidad: n });
        return " | ";
      });
    });
    return { items: items, resto: resto };
  }

  function extraerPago(t) {
    if (/\b(transferencia|transferido|transfirio|transfirieron|deposito)\b/.test(t)) return "transferencia";
    if (/\b(qr|deuna|de una|peigo)\b/.test(t)) return "qr";
    if (/\b(efectivo|contado|billetes?|sueltos?)\b/.test(t)) return "efectivo";
    return null;
  }

  function redondear(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function producto(id) { return CATALOGO.filter(function (p) { return p.id === id; })[0]; }

  function interpretar(texto) {
    var t = normalizar(texto);
    if (!t) return { tipo: "vacio" };
    if (/\b(deshacer|deshaz|borra|elimina|anula|cancela)\b/.test(t)) return { tipo: "deshacer" };
    var e = extraerProductos(t);
    var pregunta = /\b(cuanto|cuanta|cuantos|cuantas|que|hay|queda|quedan)\b/.test(t);

    if (/\b(lista|anota|anotame|agrega|apunta|pedir|falta comprar)\b/.test(t))
      return e.items.length ? { tipo: "anotar", items: e.items, conCantidad: /\d/.test(t) } : { tipo: "lista" };
    if (/\b(llego|llegaron|compre|ingresa|ingreso|entraron|recibi)\b/.test(t) && e.items.length)
      return { tipo: "entrada", items: e.items };
    if (pregunta && e.items.length && !/\bvendi\b/.test(t)) return { tipo: "stock", items: e.items };
    if (/\b(stock|inventario|existencias|agotando|acabando|agotar)\b/.test(t)) return { tipo: "stock", items: [] };
    if (/\b(cierre|cerrar|cuadre|cuadrar|resumen|caja|gane|ganancia)\b/.test(t) || (/\bvendi\b/.test(t) && pregunta && !e.items.length))
      return { tipo: "cierre" };

    if (e.items.length) {
      var lista = redondear(e.items.reduce(function (s, i) { return s + producto(i.id).precio * i.cantidad; }, 0));
      var nums = e.resto.match(/\d+(?:\.\d+)?/g);
      var total = nums ? parseFloat(nums[nums.length - 1]) : null;
      if (total !== null && /\b(cada 1|c\/u)(?=\s|$)/.test(e.resto)) {
        var otros = e.resto.replace(/\b(cada 1|c\/u)(?=\s|$)/g, "").match(/\d+(?:\.\d+)?/g);
        total = otros && e.items.length === 1 ? parseFloat(otros[otros.length - 1]) * e.items[0].cantidad : null;
      }
      return { tipo: "venta", items: e.items, total: redondear(total || lista), pago: extraerPago(t), totalCalculado: !total };
    }
    if (/\bvendi\b/.test(t)) return { tipo: "desconocido" };
    var pago = extraerPago(t);
    if (pago) return { tipo: "pago", pago: pago };
    if (/\b(hola|buenos|buenas|ayuda|como funciona)\b/.test(t)) return { tipo: "ayuda" };
    if (/\b(gracias|listo|ok|ya)\b/.test(t)) return { tipo: "gracias" };
    return { tipo: "nada" };
  }

  var api = { CATALOGO: CATALOGO, interpretar: interpretar, normalizar: normalizar, redondear: redondear, producto: producto };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.KioscoParser = api;
})(this);
