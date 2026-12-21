/* Recanto dos Lírios — página dos estúdios: conteúdo, galeria e calendário.
   São 2 estúdios iguais, cada um com o seu calendário de reservas diretas
   (content/disponibilidade/<estudio>.json, preenchido à mão).
   Para 1 estúdio, a data só fica indisponível quando os 2 estão ocupados;
   para os 2 juntos, basta um estar ocupado. */
(function () {
  "use strict";
  var AC = window.AC, esc = AC.esc, $ = AC.$, $all = AC.$all;
  var MONTHS_AHEAD = 18;

  /* ---------- datas (sempre no fuso local, ao meio-dia, para evitar saltos de horário) ---------- */
  function d0(y, m, d) { return new Date(y, m, d, 12); }
  function parseISO(s) { var p = String(s || "").slice(0, 10).split("-"); return p.length === 3 ? d0(+p[0], +p[1] - 1, +p[2]) : null; }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function addDays(d, n) { return d0(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function nights(a, b) { return Math.round((b - a) / 864e5); }
  function yes(v) { return v === true || v === "sim" || v === "true"; }
  function no(v) { return v === false || v === "nao" || v === "false"; }
  var today = (function () { var n = new Date(); return d0(n.getFullYear(), n.getMonth(), n.getDate()); })();

  /* ---------- disponibilidade: datas ocupadas marcadas à mão ---------- */
  function loadUnit(slug) {
    var manual = AC.getJSON("/content/disponibilidade/" + slug + ".json").catch(function () { return { bloqueios: [] }; });
    return manual.then(function (m) {
      m = m || {};
      var ranges = (m.bloqueios || []).slice();
      var source = ranges.length ? "manual" : "none";
      var nightsBlocked = {};
      ranges.forEach(function (r) {
        var a = parseISO(r.inicio), b = parseISO(r.fim) || (a && addDays(a, 1));
        if (!a || !b) return;
        for (var d = a; d < b; d = addDays(d, 1)) nightsBlocked[iso(d)] = true; // noites ocupadas (a saída é livre)
      });
      return { blocked: nightsBlocked, source: source };
    });
  }
  function loadAvailability(units) {
    return Promise.all(units.map(function (u) { return loadUnit(u.slug); })).then(function (list) {
      var all = {}, any = {}, rank = { none: 0, manual: 1 }, source = "none";
      list.forEach(function (u) {
        Object.keys(u.blocked).forEach(function (k) { any[k] = (any[k] || 0) + 1; });
        if (rank[u.source] > rank[source]) source = u.source;
      });
      Object.keys(any).forEach(function (k) { if (any[k] >= list.length) all[k] = true; });
      var anyMap = {}; Object.keys(any).forEach(function (k) { anyMap[k] = true; });
      // 1 estúdio: indisponível só quando todos estão ocupados · 2 estúdios: quando qualquer um está ocupado
      return { one: all, both: anyMap, source: source, count: list.length };
    });
  }

  /* ---------- calendário ---------- */
  function Calendar(root, opts) {
    this.root = root; this.blocked = opts.blocked; this.onChange = opts.onChange;
    this.start = null; this.end = null;
    this.view = d0(today.getFullYear(), today.getMonth(), 1);
    this.max = d0(today.getFullYear(), today.getMonth() + MONTHS_AHEAD, 1);
    this.render();
    var self = this;
    root.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || b.disabled) return;
      if (b.hasAttribute("data-prev")) { self.view = d0(self.view.getFullYear(), self.view.getMonth() - 1, 1); self.render(); }
      else if (b.hasAttribute("data-next")) { self.view = d0(self.view.getFullYear(), self.view.getMonth() + 1, 1); self.render(); }
      else if (b.dataset.date) self.pick(parseISO(b.dataset.date));
    });
  }
  Calendar.prototype.setBlocked = function (map) {
    this.blocked = map;
    // se a seleção atual ficou ocupada, ela é desfeita
    if (this.start && (this.isBlocked(this.start) || (this.end && !this.freeBetween(this.start, this.end)))) { this.start = this.end = null; this.onChange(null, null); }
    this.render();
  };
  Calendar.prototype.isBlocked = function (d) { return !!this.blocked[iso(d)]; };
  Calendar.prototype.freeBetween = function (a, b) {
    for (var d = a; d < b; d = addDays(d, 1)) if (this.isBlocked(d)) return false;
    return true;
  };
  Calendar.prototype.canCheckout = function (d) {
    return this.start && !this.end && d > this.start && this.freeBetween(this.start, d);
  };
  Calendar.prototype.pick = function (d) {
    if (this.start && !this.end && d > this.start) {
      if (this.freeBetween(this.start, d)) this.end = d;
      else { this.start = this.isBlocked(d) ? null : d; this.end = null; }
    } else {
      this.start = this.isBlocked(d) ? null : d; this.end = null;
    }
    this.render();
    this.onChange(this.start, this.end);
  };
  Calendar.prototype.clear = function () { this.start = this.end = null; this.render(); this.onChange(null, null); };
  Calendar.prototype.month = function (first) {
    var y = first.getFullYear(), m = first.getMonth();
    var mon = first.toLocaleDateString("pt-BR", { month: "long" });
    var title = mon.charAt(0).toUpperCase() + mon.slice(1) + " " + y;
    var html = '<div class="cal__month"><h4>' + title + '</h4><div class="cal__grid" role="grid">';
    ["D", "S", "T", "Q", "Q", "S", "S"].forEach(function (w, i) {
      var full = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"][i];
      html += '<div class="cal__dow" aria-label="' + full + '">' + w + "</div>";
    });
    for (var i = 0; i < first.getDay(); i++) html += "<div></div>";
    var days = new Date(y, m + 1, 0).getDate();
    for (var day = 1; day <= days; day++) {
      var d = d0(y, m, day), cls = ["cal__day"], dis = false, label = d.toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
      var blk = this.isBlocked(d);
      if (d < today) dis = true;
      if (blk) { cls.push("is-blocked"); label += ", indisponível"; if (!this.canCheckout(d)) dis = true; else label += " (disponível para saída)"; }
      if (+d === +today) cls.push("is-today");
      if (this.start && +d === +this.start) { cls.push("is-start"); label += ", entrada"; }
      if (this.end && +d === +this.end) { cls.push("is-end"); label += ", saída"; }
      if (this.start && this.end && d > this.start && d < this.end) cls.push("in-range");
      html += '<button type="button" class="' + cls.join(" ") + '" data-date="' + iso(d) + '" aria-label="' + label + '"' + (dis ? " disabled" : "") + ">" + day + "</button>";
    }
    return html + "</div></div>";
  };
  Calendar.prototype.render = function () {
    var next = d0(this.view.getFullYear(), this.view.getMonth() + 1, 1);
    var minView = d0(today.getFullYear(), today.getMonth(), 1);
    this.root.innerHTML =
      '<div class="cal__head"><button type="button" data-prev aria-label="Mês anterior"' + (this.view <= minView ? " disabled" : "") + '>←</button>' +
      '<span class="muted">' + (this.start && !this.end ? "Agora escolha a data de saída" : "Escolha a data de entrada") + "</span>" +
      '<button type="button" data-next aria-label="Próximo mês"' + (next >= this.max ? " disabled" : "") + ">→</button></div>" +
      '<div class="cal__months">' + this.month(this.view) + this.month(next) + "</div>";
  };

  /* ---------- galeria + lightbox ---------- */
  function gallery(c) {
    var box = $("#gallery"), imgs = (c.galeria || []).filter(function (g) { return AC.safeUrl(g.src); })
      .map(function (g) { return { src: AC.safeUrl(g.src), alt: g.alt }; });
    if (!imgs.length) { box.outerHTML = '<div class="gallery-empty">As fotos chegam em breve. Enquanto isso, peça mais imagens pelo WhatsApp.</div>'; return; }
    box.innerHTML = imgs.map(function (g, i) {
      return '<button type="button" data-i="' + i + '" aria-label="Ampliar foto ' + (i + 1) + '"><img src="' + esc(g.src) + '" alt="' + esc(g.alt || c.nome) + '" loading="lazy"></button>';
    }).join("");
    // celular: 6 fotos e um botão para as outras, para o calendário não ficar 5 telas abaixo
    if (imgs.length > 6) {
      box.classList.add("gallery--short");
      var more = document.createElement("button");
      more.type = "button"; more.className = "btn btn--dark gallery-more";
      more.textContent = "Ver as " + imgs.length + " fotos";
      more.addEventListener("click", function () {
        box.classList.remove("gallery--short"); more.remove();
        var b = $all("button", box)[6]; if (b) b.focus({ preventScroll: true });
      });
      box.parentNode.insertBefore(more, box.nextSibling);
    }
    var lb = $("#lightbox"), img = $("img", lb), cap = $("figcaption", lb), idx = 0, lastFocus;
    function show(i) { idx = (i + imgs.length) % imgs.length; img.src = imgs[idx].src; img.alt = imgs[idx].alt || ""; cap.textContent = (idx + 1) + " / " + imgs.length + (imgs[idx].alt ? " — " + imgs[idx].alt : ""); }
    function open(i) { lastFocus = document.activeElement; show(i); lb.classList.add("open"); document.body.style.overflow = "hidden"; $(".lb-close", lb).focus(); }
    function close() { lb.classList.remove("open"); document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); }
    box.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) open(+b.dataset.i); });
    $(".lb-close", lb).addEventListener("click", close);
    $(".lb-prev", lb).addEventListener("click", function () { show(idx - 1); });
    $(".lb-next", lb).addEventListener("click", function () { show(idx + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close(); else if (e.key === "ArrowLeft") show(idx - 1); else if (e.key === "ArrowRight") show(idx + 1);
    });
    var x0 = null;
    lb.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) { if (x0 == null) return; var dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1)); x0 = null; });
  }

  /* ---------- montagem da página ---------- */
  function render(c, cfg) {
    $("#stay-chamada").textContent = c.chamada || "";
    $("#stay-desc").innerHTML = (c.descricao || []).map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("");

    // ficha: só mostra o que foi informado; o que falta aparece como "consulte"
    var facts = [];
    var pend = '<span class="pending">Consulte pelo WhatsApp</span>';
    facts.push(["Unidades", esc(c.unidadesTexto || (c.unidades || []).length + " estúdios")]);
    facts.push(["Capacidade", c.capacidade ? "Até " + esc(c.capacidade) + " pessoas por estúdio" : pend]);
    if (c.camas) facts.push(["Camas", esc(c.camas)]);
    if (c.metragem) facts.push(["Área", esc(c.metragem) + " m²"]);
    if (yes(c.petFriendly)) facts.push(["Pets", "Aceita pets" + (c.taxaPet ? "<br><small class='muted'>" + esc(c.taxaPet) + "</small>" : "")]);
    if (no(c.petFriendly)) facts.push(["Pets", "Não aceita pets"]);
    var preco = c.preco || {};
    facts.push(["Valores", (preco.aPartirDe ? "R$ " + esc(preco.aPartirDe) + " a diária" : pend) + (preco.observacao ? "<br><small class='muted'>" + esc(preco.observacao) + "</small>" : "")]);
    if (cfg.checkin) facts.push(["Check-in", esc(cfg.checkin)]);
    if (cfg.checkout) facts.push(["Check-out", esc(cfg.checkout)]);
    if (c.minimoNoites) facts.push(["Estadia mínima", esc(c.minimoNoites) + (c.minimoNoites == 1 ? " noite" : " noites")]);
    var pg = cfg.pagamento || {};
    if (pg.pixChave) facts.push(["Pagamento", "Pix" + (pg.cartao ? " ou cartão de crédito (" + esc(pg.cartao) + ")" : "") +
      '<br><small class="muted">Depois da confirmação das datas. <a href="' + (window.AC_ROOT || "") + 'pagamento/index.html">Como pagar</a></small>']);
    if ((c.regras || []).length) facts.push(["Regras", c.regras.map(esc).join("<br>")]);
    [].concat(c.avaliacao || []).forEach(function (av) {
      if (!av.nota || !av.total) return;
      var avLink = AC.safeUrl(av.link);
      var avTxt = "★ " + esc(av.nota) + " · " + esc(av.total) + " avaliações" + (av.origem ? " no " + esc(av.origem) : "");
      facts.push([esc(av.unidade || "Avaliação"), avLink ? '<a href="' + esc(avLink) + '" target="_blank" rel="noopener">' + avTxt + "</a>" : avTxt]);
    });
    $("#facts").innerHTML = facts.map(function (f) { return "<li><span>" + f[0] + "</span><span>" + f[1] + "</span></li>"; }).join("");

    $("#highlights").innerHTML = (c.destaques || []).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("");
    $("#amenities").innerHTML = (c.comodidades || []).map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("");
    gallery(c);
    if (yes(c.petFriendly)) $("#pet-field").hidden = false;
  }

  function booking(c, cfg, avail) {
    var start = null, end = null;
    var sum = $("#sum"), wa = $("#req-wa"), warn = $("#req-warn"), qtd = $("#qtd");
    function nUnits() { return +qtd.value || 1; }
    function guests() {
      var a = +$("#adultos").value, k = +$("#criancas").value;
      var s = a + (a === 1 ? " adulto" : " adultos");
      if (k) s += " e " + k + (k === 1 ? " criança" : " crianças");
      if ($("#pet") && $("#pet").checked) s += ", com pet";
      return s;
    }
    function what() { return nUnits() === 2 ? "*os 2 estúdios*" : "*1 estúdio*"; }
    function message() {
      if (start && end) {
        var n = nights(start, end);
        return "Olá! Gostaria de consultar " + what() + " de " + AC.fmtDate(start) + " a " + AC.fmtDate(end) +
          " (" + n + (n === 1 ? " noite" : " noites") + "), para " + guests() + ". Vi pelo site do " + (cfg.nome || "Recanto dos Lírios") + ".";
      }
      return "Olá! Gostaria de consultar datas disponíveis para " + what() + " (" + guests() + "). Vi pelo site do " + (cfg.nome || "Recanto dos Lírios") + ".";
    }
    function update(s, e) {
      start = s; end = e;
      var n = s && e ? nights(s, e) : 0;
      sum.innerHTML =
        "<li><span>Estúdios</span><span>" + nUnits() + "</span></li>" +
        "<li><span>Entrada</span><span>" + (s ? AC.fmtDate(s) : "—") + "</span></li>" +
        "<li><span>Saída</span><span>" + (e ? AC.fmtDate(e) : "—") + "</span></li>" +
        "<li><span>Noites</span><span>" + (n || "—") + "</span></li>";
      var gente = +$("#adultos").value + +$("#criancas").value, cap = c.capacidade || 0;
      warn.textContent = cap && gente > cap * 2 ? "Os 2 estúdios juntos recebem até " + cap * 2 + " pessoas."
        : cap && gente > cap * nUnits() ? "Cada estúdio recebe até " + cap + " pessoas. Para " + gente + ", escolha os 2 estúdios."
        : c.minimoNoites && n && n < c.minimoNoites ? "Atenção: a estadia mínima é de " + c.minimoNoites + " noites." : "";
      wa.href = AC.waLink(cfg, message());
    }
    var cal = new Calendar($("#calendar"), { blocked: avail.one, onChange: update });
    qtd.addEventListener("change", function () { cal.setBlocked(nUnits() === 2 ? avail.both : avail.one); update(start, end); });
    $("#cal-clear").addEventListener("click", function () { cal.clear(); });
    $all("#adultos, #criancas, #pet").forEach(function (el) { if (el) el.addEventListener("change", function () { update(start, end); }); });
    update(null, null);

    var hint = $("#cal-source");
    hint.textContent = avail.source === "manual"
      ? "Datas riscadas já estão ocupadas. A disponibilidade final e os valores são confirmados pelo WhatsApp."
      : "Escolha as datas que você quer e envie a consulta. Nós confirmamos a disponibilidade e os valores pelo WhatsApp. Nada é reservado automaticamente.";
  }

  document.addEventListener("DOMContentLoaded", function () {
    AC.loadEstudio().then(function (c) {
      var units = (c.unidades || []).length ? c.unidades : [{ slug: "estudio-1" }];
      return Promise.all([c, AC.config, loadAvailability(units)]);
    }).then(function (r) {
      var c = r[0], cfg = r[1];
      render(c, cfg);
      booking(c, cfg, r[2]);
      AC.reveals();
      // vídeos do Instagram marcados para a página dos estúdios
      AC.getJSON("/content/reels.json").then(function (d) {
        var html = (d.itens || []).filter(function (i) { return i.estudios !== false; }).map(AC.igEmbed).join("");
        if (!html) return;
        $("#stay-reels-list").innerHTML = html;
        $("#stay-reels").hidden = false;
        AC.loadIgScript();
      }).catch(function () {});
    }).catch(function (err) {
      console.error(err);
      $("#stay-desc").innerHTML = "<p>Não foi possível carregar as informações agora. Fale com a gente pelo WhatsApp.</p>";
    });
  });
})();
