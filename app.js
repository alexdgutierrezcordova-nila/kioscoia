(function () {
  "use strict";
  var P = window.KioscoParser, $ = function (id) { return document.getElementById(id); };
  var PAGOS = { efectivo: "Efectivo", transferencia: "Transferencia", qr: "QR" };
  var S, espera, temporizadores = [];

  function el(tag, clase, texto) { var e = document.createElement(tag); if (clase) e.className = clase; if (texto != null) e.textContent = texto; return e; }
  function usd(n) { return "$" + n.toFixed(2).replace(".", ","); }
  function cant(n) { return String(P.redondear(n)).replace(".", ","); }
  function costoDe(items) { return items.reduce(function (s, i) { return s + P.producto(i.id).costo * i.cantidad; }, 0); }
  function estado(p) { var q = S.stock[p.id]; return q <= p.minimo ? "cri" : q <= p.minimo * 1.5 ? "rep" : "ok"; }

  function estadoInicial() {
    var s = { stock: {}, ventas: [], lista: {}, n: 0 };
    P.CATALOGO.forEach(function (p) { s.stock[p.id] = p.stock; });
    [[{ leche: 2, huevos: 1 }, "efectivo"], [{ atun: 4, fideo: 3 }, "efectivo"], [{ agua: 2 }, "transferencia"], [{ jabon: 3, azucar: 2 }, "qr"], [{ tomate: 5, arroz: 10 }, "efectivo"]]
      .forEach(function (v) {
        var items = Object.keys(v[0]).map(function (id) { return { id: id, cantidad: v[0][id] }; });
        s.ventas.push({ n: ++s.n, items: items, pago: v[1], total: P.redondear(items.reduce(function (t, i) { return t + P.producto(i.id).precio * i.cantidad; }, 0)) });
      });
    return s;
  }
  function resumen() {
    var r = { n: S.ventas.length, total: 0, efectivo: 0, transferencia: 0, qr: 0, costo: 0 };
    S.ventas.forEach(function (v) { r.total += v.total; r[v.pago] += v.total; r.costo += costoDe(v.items); });
    r.ganancia = r.total - r.costo; return r;
  }

  /* ---------- Paneles ---------- */
  var previo = {};
  function pintar() {
    var r = resumen();
    $("c-total").textContent = usd(r.total); $("c-ventas").textContent = r.n + (r.n === 1 ? " venta" : " ventas");
    $("c-ef").textContent = usd(r.efectivo); $("c-tr").textContent = usd(r.transferencia); $("c-qr").textContent = usd(r.qr);
    $("c-costo").textContent = usd(r.costo); $("c-gan").textContent = usd(r.ganancia);
    var rep = $("reparto"); rep.textContent = "";
    [["efectivo", "p-ef"], ["transferencia", "p-tr"], ["qr", "p-qr"]].forEach(function (x) { if (r[x[0]] > 0) { var i = el("i", x[1]); i.style.flex = r[x[0]] + " 0 0"; rep.append(i); } });

    var ul = $("stock"), criticos = 0; ul.textContent = "";
    P.CATALOGO.forEach(function (p) {
      var e = estado(p), li = el("li"); if (e === "cri") criticos++;
      if (previo[p.id] != null && previo[p.id] !== S.stock[p.id]) li.className = "cambio";
      previo[p.id] = S.stock[p.id];
      li.append(el("span", "", p.nombre), el("b", "", cant(S.stock[p.id])), el("span", "est " + e, { ok: "Bien", rep: "Reponer", cri: "Crítico" }[e])); ul.append(li);
    });
    $("globo-stock").hidden = !criticos; $("globo-stock").textContent = criticos;

    var ids = Object.keys(S.lista), l = $("lista"); l.textContent = "";
    if (!ids.length) l.append(el("li", "vacia", "Todavía no hay nada por comprar. Escribe «Anota 12 aceites»."));
    ids.forEach(function (id) {
      var li = el("li"), b = el("button", "", "Ya llegó"); b.type = "button";
      b.onclick = function () { var n = S.lista[id]; delete S.lista[id]; S.stock[id] += n; pintar(); bot("Sumé " + cant(n) + " al stock de " + P.producto(id).nombre + ". Ahora tienes " + cant(S.stock[id]) + "."); };
      li.append(el("b", "", cant(S.lista[id])), el("span", "", P.producto(id).nombre), b); l.append(li);
    });
    $("globo-lista").hidden = !ids.length; $("globo-lista").textContent = ids.length;
  }

  /* ---------- Mensajes ---------- */
  function poner(nodo) { $("mensajes").append(nodo); $("mensajes").scrollTop = $("mensajes").scrollHeight; return nodo; }
  function bot(texto, clase) { var m = el("div", "msj " + (clase || "")); if (texto) m.append(el("p", "", texto)); return poner(m); }
  function yo(texto, voz) { var m = el("div", "msj yo"); if (voz) m.append(el("span", "voz", "Dictado por voz")); m.append(el("p", "", texto)); poner(m); }
  function fila(a, b, clase) { var d = el("div", "fila " + (clase || "")); d.append(el("span", "", a), el("span", "", b)); return d; }
  function botones(m, defs) {
    var c = el("div", "acciones");
    defs.forEach(function (d) { var b = el("button", d[2] || "", d[0]); b.type = "button"; b.onclick = function () { d[1](b, c); }; c.append(b); });
    m.append(c); $("mensajes").scrollTop = $("mensajes").scrollHeight; return c;
  }
  function apagar(c) { c.querySelectorAll("button").forEach(function (b) { b.disabled = true; }); }

  /* ---------- Acciones ---------- */
  function faltantes(items) { return items.filter(function (i) { return S.stock[i.id] < i.cantidad; }); }
  function avisarFalta(f) { bot("No registré la venta. " + f.map(function (i) { return "De " + P.producto(i.id).nombre + " quedan " + cant(S.stock[i.id]) + " y pides " + cant(i.cantidad); }).join(". ") + ". Si llegó mercadería, escribe por ejemplo «Llegaron 12 aceites»."); }

  function vender(r) {
    var f = faltantes(r.items); if (f.length) return avisarFalta(f);
    if (!r.pago) {
      espera = r; var m = bot("Son " + usd(r.total) + ". ¿Cómo te pagaron?");
      botones(m, Object.keys(PAGOS).map(function (k) { return [PAGOS[k], function (b, c) { apagar(c); if (espera === r) { yo(PAGOS[k]); cobrar(k); } }]; })); return;
    }
    var v = { n: ++S.n, items: r.items, pago: r.pago, total: r.total }, antes = {};
    v.items.forEach(function (i) { antes[i.id] = estado(P.producto(i.id)); S.stock[i.id] = P.redondear(S.stock[i.id] - i.cantidad); });
    S.ventas.push(v); pintar(); v.nodo = bot(""); tarjeta(v, r.totalCalculado);
    alertar(v.items.filter(function (i) { return antes[i.id] !== "cri"; }));
  }
  function cobrar(pago) { var r = espera; espera = null; r.pago = pago; vender(r); }

  function tarjeta(v, calculado) {
    var m = v.nodo; m.textContent = ""; m.className = "msj";
    m.append(el("h3", "", "Venta " + v.n + " registrada"));
    v.items.forEach(function (i) { m.append(fila(P.producto(i.id).nombre, "× " + cant(i.cantidad))); });
    m.append(fila("Pago", PAGOS[v.pago]), fila("Total", usd(v.total), "fuerte"));
    if (calculado) m.append(el("small", "nota", "Total calculado con tus precios guardados."));
    botones(m, [["Editar", function () { editar(v); }], ["Deshacer", function () { deshacer(v); }]]);
  }
  function alertar(items) {
    items.forEach(function (i) {
      var p = P.producto(i.id); if (estado(p) !== "cri") return;
      temporizadores.push(setTimeout(function () {
        if (estado(p) !== "cri") return;
        var m = bot("", "alerta"); m.append(el("h3", "", "Se está acabando: " + p.nombre), el("p", "", "Quedan " + cant(S.stock[p.id]) + " y tu mínimo es " + p.minimo + "."));
        botones(m, [["Anotar " + p.pedido + " para comprar", function (b, c) { apagar(c); anotar([{ id: p.id, cantidad: p.pedido }]); }, "pri"], ["Ahora no", function (b, c) { apagar(c); }]]);
      }, 700));
    });
  }
  function devolver(v) { v.items.forEach(function (i) { S.stock[i.id] = P.redondear(S.stock[i.id] + i.cantidad); }); }
  function deshacer(v) {
    var k = S.ventas.indexOf(v); if (k < 0) return;
    S.ventas.splice(k, 1); devolver(v); pintar();
    if (v.nodo) { v.nodo.classList.add("anulada"); v.nodo.querySelector("h3").textContent = "Venta " + v.n + " anulada"; v.nodo.querySelector(".acciones").remove(); }
    bot("Anulé la venta " + v.n + " y devolví los productos al stock.");
  }
  function editar(v) {
    var m = v.nodo; m.textContent = ""; m.className = "msj editor"; m.append(el("h3", "", "Editar venta " + v.n));
    function campo(t, nodo) { var l = el("label", "", t); l.append(nodo); m.append(l); return nodo; }
    function numero(val, paso) { var i = el("input"); i.type = "number"; i.min = paso; i.step = paso; i.value = val; return i; }
    var qs = v.items.map(function (i) { return campo(P.producto(i.id).nombre, numero(i.cantidad, "0.5")); });
    var pago = el("select"); Object.keys(PAGOS).forEach(function (k) { var o = el("option", "", PAGOS[k]); o.value = k; o.selected = k === v.pago; pago.append(o); }); campo("Pago", pago);
    var tot = campo("Total ($)", numero(v.total, "0.01"));
    var tocado = false; tot.oninput = function () { tocado = true; };
    qs.forEach(function (q) { q.oninput = function () { if (!tocado) tot.value = P.redondear(v.items.reduce(function (s, i, k) { return s + P.producto(i.id).precio * (+qs[k].value || 0); }, 0)); }; });
    botones(m, [["Guardar", function () {
      var nuevos = v.items.map(function (i, k) { return { id: i.id, cantidad: +qs[k].value }; });
      if (nuevos.some(function (i) { return !(i.cantidad > 0); }) || !(+tot.value > 0)) { bot("Las cantidades y el total deben ser mayores que cero."); return; }
      devolver(v); var f = faltantes(nuevos);
      if (f.length) { v.items.forEach(function (i) { S.stock[i.id] -= i.cantidad; }); bot("No alcanza el stock para ese cambio."); return; }
      nuevos.forEach(function (i) { S.stock[i.id] = P.redondear(S.stock[i.id] - i.cantidad); });
      v.items = nuevos; v.pago = pago.value; v.total = P.redondear(+tot.value); tarjeta(v); pintar(); alertar(nuevos);
    }, "pri"], ["Cancelar", function () { tarjeta(v); }]]);
  }
  function anotar(items) {
    items.forEach(function (i) { S.lista[i.id] = i.cantidad; }); pintar();
    bot("Anotado en tu lista de compras: " + items.map(function (i) { return cant(i.cantidad) + " de " + P.producto(i.id).nombre; }).join(", ") + ".");
  }
  function mostrarLista() {
    var ids = Object.keys(S.lista); if (!ids.length) return bot("Tu lista está vacía. Escribe por ejemplo «Anota 12 aceites».");
    var m = bot(""); m.append(el("h3", "", "Lista de compras")); ids.forEach(function (id) { m.append(fila(P.producto(id).nombre, "× " + cant(S.lista[id]))); }); $("mensajes").scrollTop = 1e6;
  }
  function mostrarStock(items) {
    var ps = items.length ? items.map(function (i) { return P.producto(i.id); }) : P.CATALOGO.filter(function (p) { return estado(p) !== "ok"; });
    if (!ps.length) return bot("Todo está bien abastecido.");
    var m = bot(""); m.append(el("h3", "", items.length ? "Te queda" : "Por acabarse")); ps.forEach(function (p) { m.append(fila(p.nombre, cant(S.stock[p.id]))); }); $("mensajes").scrollTop = 1e6;
  }
  function cierre(automatico) {
    var r = resumen(), m = bot("");
    m.append(el("h3", "", automatico ? "Cierre de caja de las 21h00" : "Resumen de caja de hoy"), fila("Ventas registradas", r.n), fila("Efectivo en caja", usd(r.efectivo)), fila("Transferencias", usd(r.transferencia)), fila("Cobros por QR", usd(r.qr)),
      fila("Total vendido", usd(r.total), "fuerte"), fila("Costo de lo vendido", usd(r.costo)), fila("Ganancia estimada", usd(r.ganancia), "fuerte gan"));
    var c = P.CATALOGO.filter(function (p) { return estado(p) === "cri"; });
    if (c.length) m.append(el("small", "nota", "Por reponer: " + c.map(function (p) { return p.nombre + " (" + cant(S.stock[p.id]) + ")"; }).join(", ") + "."));
    $("mensajes").scrollTop = 1e6;
  }

  function procesar(texto, voz) {
    texto = texto.trim(); if (!texto) return; yo(texto, voz);
    var r = P.interpretar(texto);
    if (r.tipo === "pago" && espera) return cobrar(r.pago);
    if (r.tipo !== "pago") espera = null;
    if (r.items && r.items.some(function (i) { return !(i.cantidad > 0); })) return bot("La cantidad debe ser mayor que cero.");
    switch (r.tipo) {
      case "venta": return vender(r);
      case "cierre": return cierre(false);
      case "stock": return mostrarStock(r.items);
      case "lista": return mostrarLista();
      case "anotar": return anotar(r.items.map(function (i) { return { id: i.id, cantidad: r.conCantidad ? i.cantidad : P.producto(i.id).pedido }; }));
      case "entrada": r.items.forEach(function (i) { S.stock[i.id] += i.cantidad; delete S.lista[i.id]; }); pintar(); return bot("Sumé al stock: " + r.items.map(function (i) { return P.producto(i.id).nombre + ", ahora tienes " + cant(S.stock[i.id]); }).join("; ") + ".");
      case "deshacer": var u = S.ventas[S.ventas.length - 1]; return u && u.nodo ? deshacer(u) : bot("No hay ventas tuyas por deshacer.");
      case "gracias": return bot("Aquí estoy para la siguiente venta.");
      case "desconocido": return bot("No reconocí ese producto. Esta demo maneja 10: " + P.CATALOGO.map(function (p) { return p.nombre; }).join(", ") + ".");
      default: return ayuda();
    }
  }
  function ayuda() { bot("Cuéntame la venta como se la dirías a alguien: qué vendiste, en cuánto y cómo te pagaron. También puedes preguntarme cuánto vendiste o qué se está acabando."); }

  /* ---------- Voz ---------- */
  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition, rec = null;
  $("mic").onclick = function () {
    if (!Rec) return bot("Este navegador no permite dictar. Escribe el mensaje o abre la demo en Chrome.");
    if (rec) { rec.stop(); return; }
    rec = new Rec(); rec.lang = "es-EC"; rec.interimResults = true; var final = "";
    rec.onresult = function (e) { var t = ""; for (var i = 0; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) final = t; } $("texto").value = t; };
    rec.onerror = function (e) { if (e.error !== "aborted") bot(e.error === "not-allowed" ? "Necesito permiso para usar el micrófono. Actívalo en el navegador o escribe el mensaje." : "No pude escuchar bien. Intenta otra vez o escribe el mensaje."); };
    rec.onend = function () { rec = null; $("mic").setAttribute("aria-pressed", "false"); $("texto").placeholder = "Escribe lo que vendiste"; if (final) { $("texto").value = ""; procesar(final, true); } };
    $("mic").setAttribute("aria-pressed", "true"); $("texto").value = ""; $("texto").placeholder = "Te escucho…"; rec.start();
  };

  /* ---------- Inicio ---------- */
  function ver(v) { document.querySelector("main").dataset.activa = v; document.querySelectorAll(".pestanas button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.vista === v)); }); $("mensajes").scrollTop = 1e6; }
  document.querySelectorAll(".pestanas button").forEach(function (b) { b.onclick = function () { ver(b.dataset.vista); }; });
  ["Vendí 2 aceites y 3 libras de arroz a 8,50 por transferencia", "¿Cuánto vendí y gané hoy?", "¿Qué se está acabando?", "Vendí 2 fideos y 1 atún", "Llegaron 12 aceites", "Lista de compras"].forEach(function (t) { var b = el("button", "", t); b.type = "button"; b.onclick = function () { procesar(t); }; $("sugerencias").append(b); });
  $("form").onsubmit = function (e) { e.preventDefault(); var t = $("texto").value; $("texto").value = ""; procesar(t); };
  $("cerrar-dia").onclick = function () { $("reloj").textContent = "21:00"; ver("chat"); cierre(true); };
  function iniciar() {
    temporizadores.forEach(clearTimeout); temporizadores = []; espera = null; previo = {}; if (rec) rec.abort();
    S = estadoInicial(); $("mensajes").textContent = ""; $("reloj").textContent = "10:15"; ver("chat"); pintar();
    bot("Hola, soy KioscoIA. Cuéntame qué vendiste, por voz o por texto, y yo llevo la caja y el stock."); bot("Prueba tocando el primer ejemplo de abajo.");
  }
  $("reiniciar").onclick = iniciar; iniciar();
})();
