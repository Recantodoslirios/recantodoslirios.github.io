/* Recanto dos Lírios — pagamento por Pix (QR Code e copia e cola) e gerador de link de cobrança.
   Tudo roda no navegador: o código Pix é montado aqui (padrão BR Code do Banco Central),
   sem servidor e sem guardar nada. */
(function () {
  "use strict";
  var AC = window.AC, $ = AC.$, esc = AC.esc;
  var NOMES = { "1": "1 estúdio", "2": "2 estúdios" };

  /* ---------- BR Code (Pix estático) ---------- */
  function tlv(id, v) { v = String(v); return id + (v.length < 10 ? "0" : "") + v.length + v; }
  function semAcento(s, max) {
    return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9 .\-]/g, "").trim().toUpperCase().slice(0, max);
  }
  function crc16(s) {
    var crc = 0xFFFF;
    for (var i = 0; i < s.length; i++) {
      crc ^= s.charCodeAt(i) << 8;
      for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return ("000" + crc.toString(16).toUpperCase()).slice(-4);
  }
  function chaveNormalizada(p) {
    var k = String(p.pixChave || "").trim(), t = String(p.pixTipo || "");
    if (/CPF|CNPJ/i.test(t)) return k.replace(/\D/g, "");
    if (/telefone/i.test(t)) { var d = k.replace(/\D/g, ""); return k.charAt(0) === "+" ? "+" + d : "+55" + d; }
    if (/mail/i.test(t)) return k.toLowerCase();
    return k;
  }
  function pixCode(p, valor, txid) {
    var s = tlv("00", "01") +
      tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", chaveNormalizada(p))) +
      tlv("52", "0000") + tlv("53", "986") +
      (valor > 0 ? tlv("54", valor.toFixed(2)) : "") +
      tlv("58", "BR") +
      tlv("59", semAcento(p.pixTitular, 25) || "RECANTO DOS LIRIOS") +
      tlv("60", semAcento(p.pixCidade || "Sao Jose", 15)) +
      tlv("62", tlv("05", (String(txid || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25)) || "***")) +
      "6304";
    return s + crc16(s);
  }

  /* ---------- utilidades ---------- */
  function lerValor(s) {
    s = String(s || "").trim().replace(/[^\d,.]/g, "");
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");   // 1.167,00
    else s = s.replace(/,/g, "");                                            // 1,167.00 ou 1167
    var n = Math.round(parseFloat(s) * 100) / 100;
    return isFinite(n) && n > 0 && n < 1000000 ? n : 0;
  }
  function reais(n) { return "R$ " + n.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "."); }
  function dataOk(s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s + "T12:00:00")); }
  function dataBR(s) { var p = s.split("-"); return p[2] + "/" + p[1] + "/" + p[0]; }
  function noites(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5); }
  function periodo(entrada, saida) {
    if (!dataOk(entrada) || !dataOk(saida) || noites(entrada, saida) < 1) return "";
    var n = noites(entrada, saida);
    return dataBR(entrada) + " a " + dataBR(saida) + " (" + n + (n === 1 ? " noite" : " noites") + ")";
  }
  function copiar(texto, botao) {
    function ok() { var t = botao.textContent; botao.textContent = "Copiado ✓"; setTimeout(function () { botao.textContent = t; }, 2000); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(texto).then(ok, fallback); } else fallback();
    function fallback() {
      var ta = document.createElement("textarea"); ta.value = texto; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); ok(); } catch (e) { window.prompt("Copie o texto:", texto); }
      document.body.removeChild(ta);
    }
  }
  function qrSvg(texto) {
    var q = window.qrcode(0, "M"); q.addData(texto); q.make();
    return q.createSvgTag({ cellSize: 6, margin: 3, scalable: true, alt: "QR Code Pix", title: "QR Code Pix" });
  }

  /* ---------- página do hóspede ---------- */
  function paginaHospede(cfg) {
    var p = cfg.pagamento || {};
    var box = $("#pay");
    if (!p.pixChave) { box.innerHTML = '<p class="muted">As formas de pagamento são combinadas pelo WhatsApp.</p>'; return; }
    var q = new URLSearchParams(location.search);
    var valor = lerValor(q.get("valor"));
    var chale = NOMES[q.get("estudios")] || "";
    var per = periodo(q.get("entrada"), q.get("saida"));
    var nome = String(q.get("nome") || "").slice(0, 60);
    var ref = ("RDL" + String(q.get("estudios") || "1").replace(/\D/g, "") + "E" + String(q.get("entrada") || "").replace(/\D/g, "")).toUpperCase();
    var code = pixCode(p, valor, valor ? ref : "");
    var desc = [chale, per].filter(Boolean).join(", ");

    var resumo = valor
      ? '<div class="pay__total"><span class="eyebrow">Valor total da hospedagem</span><strong>' + reais(valor) + "</strong>" +
        (desc ? '<span class="muted">' + esc(desc) + "</span>" : "") + (nome ? '<span class="muted">Hóspede: ' + esc(nome) + "</span>" : "") + "</div>"
      : '<p class="muted">Enviamos pelo WhatsApp o link com o valor total da sua hospedagem. Se preferir, pague pela chave Pix abaixo, digitando o valor combinado.</p>';

    var msgPix = "Olá! Fiz o Pix" + (valor ? " de " + reais(valor) : "") + " da hospedagem" + (desc ? " (" + desc + ")" : "") + ". Segue o comprovante:";
    var msgCartao = "Olá! Prefiro pagar a hospedagem" + (desc ? " (" + desc + ")" : "") + (valor ? ", no valor de " + reais(valor) + "," : "") + " no cartão. Podem me enviar o link do " + (p.cartao || "pagamento") + "?";

    box.innerHTML = resumo +
      (p.aviso ? '<p class="pay__aviso">' + esc(p.aviso) + "</p>" : "") +
      '<div class="pay__grid">' +
        '<div class="pay__card"><h2>Pix</h2>' +
          '<div class="pay__qr">' + qrSvg(code) + "</div>" +
          '<p class="muted small">Abra o app do seu banco, escolha <b>Pix &gt; Ler QR Code</b> ou use o <b>Pix copia e cola</b>' + (valor ? ": o valor já vem preenchido." : ".") + "</p>" +
          '<button class="btn btn--solid" type="button" id="copy-code">Copiar código Pix copia e cola</button>' +
          '<dl class="pay__dados"><dt>Chave Pix (' + esc(p.pixTipo || "chave") + ")</dt><dd><span id=\"pix-key\">" + esc(p.pixChave) + '</span> <button class="pay__mini" type="button" id="copy-key">Copiar</button></dd>' +
          "<dt>Titular</dt><dd>" + esc(p.pixTitular || "") + "</dd>" + (p.pixBanco ? "<dt>Banco</dt><dd>" + esc(p.pixBanco) + "</dd>" : "") + "</dl>" +
          '<a class="btn btn--wa" target="_blank" rel="noopener" href="' + esc(AC.waLink(cfg, msgPix)) + '">Enviar comprovante no WhatsApp</a>' +
        "</div>" +
        (p.cartao ? '<div class="pay__card"><h2>Cartão de crédito</h2>' +
          '<p>Prefere cartão? Enviamos um link de pagamento seguro do <b>' + esc(p.cartao) + "</b> pelo WhatsApp.</p>" +
          '<a class="btn btn--dark" target="_blank" rel="noopener" href="' + esc(AC.waLink(cfg, msgCartao)) + '">Pedir link do cartão</a></div>' : "") +
      "</div>";

    $("#copy-code").addEventListener("click", function () { copiar(code, this); });
    $("#copy-key").addEventListener("click", function () { copiar(chaveNormalizada(p), this); });
  }

  /* ---------- gerador de link (uso da anfitriã) ---------- */
  function gerador(cfg) {
    var f = $("#gen"), out = $("#gen-out");
    var p = cfg.pagamento || {};
    if (!p.pixChave) {
      $("#gen-aviso").hidden = false; // sem chave Pix cadastrada, a página do hóspede não mostra o QR Code
    }
    var diaria = 0;
    AC.loadEstudio().then(function (c) { diaria = lerValor((c.preco || {}).aPartirDe); sugerir(); });
    function v(n) { return f.elements[n].value.trim(); }
    function sugerir() {
      var n = dataOk(v("entrada")) && dataOk(v("saida")) ? noites(v("entrada"), v("saida")) : 0;
      var q = +v("estudios") || 1;
      $("#gen-sugestao").textContent = n > 0 && diaria ? "Sugestão: " + n + " noites × " + q + (q === 1 ? " estúdio" : " estúdios") + " × " + reais(diaria) + " = " + reais(n * q * diaria) + ". Em datas especiais, digite o valor combinado." : "";
      if (n > 0 && diaria && !f.elements.valor.dataset.mexeu) f.elements.valor.value = (n * q * diaria).toFixed(2).replace(".", ",");
    }
    f.elements.valor.addEventListener("input", function () { this.dataset.mexeu = "1"; });
    ["estudios", "entrada", "saida"].forEach(function (n) { f.elements[n].addEventListener("change", sugerir); });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var valor = lerValor(v("valor"));
      var per = periodo(v("entrada"), v("saida"));
      if (!valor || !per) { out.hidden = false; out.innerHTML = '<p class="pay__aviso">Preencha as datas (saída depois da entrada) e o valor.</p>'; return; }
      var base = (cfg.dominio || location.origin).replace(/\/$/, "") + "/pagamento/";
      var qs = new URLSearchParams({ estudios: v("estudios"), entrada: v("entrada"), saida: v("saida"), valor: valor.toFixed(2) });
      if (v("nome")) qs.set("nome", v("nome"));
      var link = base + "?" + qs.toString();
      var msg = "Olá" + (v("nome") ? ", " + v("nome") : "") + "! Suas datas no " + (cfg.nome || "Recanto dos Lírios") + " (" + NOMES[v("estudios")] + ") estão disponíveis: " + per + ".\n" +
        "Valor total: " + reais(valor) + ".\n\nPara confirmar a reserva, pague por Pix por este link (QR Code e copia e cola com o valor já preenchido):\n" + link +
        (p.cartao ? "\n\nSe preferir cartão de crédito, me avise que envio o link do " + p.cartao + "." : "");
      var fone = v("fone").replace(/\D/g, "");
      if (fone && fone.length <= 11) fone = "55" + fone;
      var wa = "https://wa.me/" + fone + "?text=" + encodeURIComponent(msg);
      out.hidden = false;
      out.innerHTML = '<label class="eyebrow" for="gen-msg">Mensagem para o hóspede</label><textarea id="gen-msg" rows="9" readonly>' + esc(msg) + "</textarea>" +
        '<div class="actions"><a class="btn btn--wa" target="_blank" rel="noopener" href="' + esc(wa) + '">Enviar no WhatsApp</a>' +
        '<button class="btn btn--dark" type="button" id="gen-copy">Copiar mensagem</button>' +
        '<a class="btn btn--dark" target="_blank" rel="noopener" href="' + esc(link) + '">Ver página de pagamento</a></div>';
      $("#gen-copy").addEventListener("click", function () { copiar(msg, this); });
    });
  }

  window.ACPix = { pixCode: pixCode, crc16: crc16, lerValor: lerValor };
  document.addEventListener("DOMContentLoaded", function () {
    AC.config.then(function (cfg) {
      if ($("#pay")) paginaHospede(cfg);
      if ($("#gen")) gerador(cfg);
    });
  });
})();
