/* Recanto dos Lírios — script comum a todas as páginas.
   Todo o conteúdo editável vem de /content/*.json (editados direto nos arquivos). */
(function () {
  "use strict";

  // Raiz do site, descoberta pelo endereço deste arquivo (sem script embutido nas páginas,
  // o que permite a política de segurança CSP bloquear qualquer script embutido).
  var me = document.currentScript && document.currentScript.src;
  window.AC_ROOT = me ? me.replace(/assets\/js\/site\.js(\?.*)?$/, "") : "/";

  // Proteção contra clickjacking: o site não pode ser aberto dentro de outro site.
  if (window.top !== window.self) { try { window.top.location = window.location.href; } catch (e) { document.documentElement.style.display = "none"; } }

  var cache = {};

  /* ---------- utilitários ---------- */
  function getJSON(path) {
    if (!cache[path]) {
      cache[path] = fetch(path.charAt(0) === "/" ? (window.AC_ROOT || "") + path.slice(1) : path, { cache: "no-cache" }).then(function (r) {
        if (!r.ok) throw new Error(path + " " + r.status);
        return r.json();
      });
    }
    return cache[path];
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u || "").trim();
    if (/^\/(?!\/)/.test(u)) return (window.AC_ROOT || "") + u.slice(1);
    return /^https?:\/\//i.test(u) ? u : "";
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function waLink(cfg, msg) {
    var num = String(cfg.whatsapp || "").replace(/\D/g, "");
    var text = encodeURIComponent(msg || cfg.whatsappMensagemPadrao || "Olá!");
    return "https://wa.me/" + num + "?text=" + text;
  }
  function igUrl(cfg) {
    var h = String(cfg.instagram || "").trim();
    if (!h) return "";
    if (/^https?:\/\//i.test(h)) return h;
    return "https://www.instagram.com/" + h.replace(/^@/, "") + "/";
  }
  function igHandle(cfg) {
    var h = String(cfg.instagram || "").trim();
    if (!h) return "";
    var m = h.match(/instagram\.com\/([^/?#]+)/i);
    return "@" + (m ? m[1] : h.replace(/^@/, ""));
  }
  function fmtDate(d) {
    return d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
  }
  function km(a, b) {
    var R = 6371, toR = Math.PI / 180;
    var dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function hasCoords(loc) { return loc && typeof loc.lat === "number" && typeof loc.lng === "number"; }
  // "22,5 km · 30 min" → 22.5 (para ordenar a lista)
  function kmFromText(s) { var m = String(s || "").match(/([\d.,]+)\s*km/i); return m ? parseFloat(m[1].replace(",", ".")) : null; }

  var ICON = {
    wa: '<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path d="M16.04 3C9.4 3 4 8.38 4 15c0 2.12.56 4.18 1.62 6L4 29l8.2-1.6A12 12 0 0 0 16.04 27C22.66 27 28 21.62 28 15S22.66 3 16.04 3Zm0 21.8c-1.8 0-3.56-.48-5.1-1.4l-.36-.22-4.86.95.98-4.72-.24-.38A9.75 9.75 0 0 1 6.2 15c0-5.42 4.42-9.82 9.84-9.82 5.42 0 9.8 4.4 9.8 9.82s-4.38 9.8-9.8 9.8Zm5.4-7.34c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.45.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.79.37-.27.3-1.03 1.01-1.03 2.47s1.06 2.86 1.2 3.06c.15.2 2.08 3.18 5.04 4.46.7.3 1.25.48 1.68.62.7.22 1.35.19 1.86.12.57-.09 1.75-.72 2-1.41.24-.7.24-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z"/></svg>'
  };

  /* ---------- elementos ligados à configuração ---------- */
  function applyConfig(cfg) {
    // Links de WhatsApp: data-wa="mensagem opcional"
    $all("[data-wa]").forEach(function (a) {
      a.href = waLink(cfg, a.getAttribute("data-wa") || "");
      a.target = "_blank"; a.rel = "noopener";
    });
    // Instagram: sem perfil cadastrado, os links somem
    var ig = igUrl(cfg);
    $all("[data-ig]").forEach(function (a) {
      if (ig) { a.href = ig; a.target = "_blank"; a.rel = "noopener"; }
      else (a.closest("li") || a).hidden = true;
    });
    $all("[data-ig-handle]").forEach(function (el) { if (igHandle(cfg)) el.innerHTML = esc(igHandle(cfg)).replace(/([_.])/g, "$1<wbr>"); });
    $all("[data-cfg-mail]").forEach(function (a) {
      if (cfg.email) { a.href = "mailto:" + cfg.email; a.textContent = cfg.email; } else a.closest("li").hidden = true;
    });
    $all("[data-cfg-phone]").forEach(function (el) {
      var n = String(cfg.whatsapp || "").replace(/\D/g, "");
      if (n) el.textContent = "+" + n.replace(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/, "$1 ($2) $3-$4");
    });
    $all("[data-cfg-maps]").forEach(function (a) {
      var u = safeUrl(cfg.googleMapsLink);
      if (!u && hasCoords(cfg.localizacao)) u = "https://www.google.com/maps/search/?api=1&query=" + cfg.localizacao.lat + "," + cfg.localizacao.lng;
      if (u) { a.href = u; a.target = "_blank"; a.rel = "noopener"; }
    });
    $all("[data-cfg-address]").forEach(function (el) {
      var cidade = [cfg.bairro, cfg.cidade].filter(Boolean).join(", ") + "/" + cfg.estado;
      el.textContent = cfg.endereco ? cfg.endereco + " — " + cidade : cidade;
    });
  }

  function floatingWhatsApp(cfg) {
    if (!cfg.whatsapp) return;
    var a = document.createElement("a");
    a.className = "wa-float";
    var msg = document.body.getAttribute("data-wa-msg") || cfg.whatsappMensagemPadrao;
    a.href = waLink(cfg, msg);
    a.target = "_blank"; a.rel = "noopener";
    a.setAttribute("aria-label", "Falar com a gente pelo WhatsApp");
    a.innerHTML = ICON.wa + '<span class="tip">Fale com a gente</span>';
    document.body.appendChild(a);
  }

  /* ---------- cabeçalho, menu, animações ---------- */
  function header() {
    var h = $(".site-header");
    if (!h) return;
    var onScroll = function () { h.classList.toggle("is-solid", window.scrollY > 60); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    var t = $(".menu-toggle");
    if (t) t.addEventListener("click", function () {
      var open = document.body.classList.toggle("menu-open");
      t.setAttribute("aria-expanded", open);
    });
    $all(".nav a").forEach(function (a) {
      a.addEventListener("click", function () { document.body.classList.remove("menu-open"); if (t) t.setAttribute("aria-expanded", "false"); });
    });
    // Esc fecha o menu do celular e devolve o foco ao botão
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !document.body.classList.contains("menu-open")) return;
      document.body.classList.remove("menu-open");
      if (t) { t.setAttribute("aria-expanded", "false"); t.focus(); }
    });
  }
  function reveals() {
    var els = $all(".reveal");
    if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (e) { io.observe(e); });
  }
  function observeNew(root) {
    $all(".reveal", root).forEach(function (e) { e.classList.add("is-in"); });
  }

  /* ---------- estúdios ---------- */
  function loadEstudio() { return getJSON("/content/estudio.json"); }

  function stayPrice(c) {
    var p = (c.preco || {}).aPartirDe, bits = [];
    if (c.capacidade) bits.push("até " + esc(c.capacidade) + " pessoas por estúdio");
    if (c.minimoNoites) bits.push("mínimo " + esc(c.minimoNoites) + (c.minimoNoites == 1 ? " noite" : " noites"));
    return '<p class="stay__price">' + (p ? "<strong>R$ " + esc(p) + "</strong> a diária" : "<strong>Valores</strong> sob consulta pelo WhatsApp") +
      (bits.length ? '<span> · ' + bits.join(" · ") + "</span>" : "") +
      ((c.preco || {}).observacao ? "<br><small>" + esc(c.preco.observacao) + ".</small>" : "") + "</p>";
  }
  function renderStay(c) {
    var box = $("#stays-list");
    if (!box) return;
    var url = (window.AC_ROOT || "") + "estudios/index.html";
    var img = safeUrl(c.imagemCapa);
    var tags = (c.destaques || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    box.innerHTML = '<article class="stay reveal">' +
      '<a class="stay__media" href="' + url + '" aria-label="Conhecer os estúdios">' +
      (img ? '<img src="' + esc(img) + '" alt="' + esc(c.imagemCapaAlt || "Estúdio do Recanto dos Lírios") + '" loading="lazy">' : "") + "</a>" +
      '<div class="stay__body"><span class="placa">' + esc(c.unidadesTexto || "2 estúdios iguais") + "</span>" +
      "<h3>" + esc(c.nome) + "</h3>" +
      '<p class="chamada">' + esc(c.chamada) + "</p>" +
      '<p class="muted">' + esc(c.resumo) + "</p>" +
      '<ul class="stay__tags">' + tags + "</ul>" +
      stayPrice(c) +
      '<div class="stay__actions"><a class="btn btn--dark" href="' + url + '">Ver fotos e detalhes</a>' +
      '<a class="link-arrow" href="' + url + '#disponibilidade">Consultar datas</a></div>' +
      "</div></article>";
    reveals();
  }

  /* ---------- Instagram / Reels ---------- */
  function renderReels(data, cfg) {
    var sec = $("#instagram"), box = $("#reels");
    if (!box) return;
    var items = (data.itens || []).filter(function (i) { return /instagram\.com\/(reel|p|tv)\//i.test(i.url || ""); });
    if (!items.length) { if (sec && !igUrl(cfg)) sec.hidden = true; return; } // sem vídeos e sem perfil, a seção some
    var tiles = $all(".reel-tile", box);
    box.innerHTML = items.map(igEmbed).join("");
    tiles.slice(0, Math.max(0, 4 - items.length)).forEach(function (t) { box.appendChild(t); });
    loadIgScript();
  }
  function reelUrl(url) {
    var m = String(url || "").match(/instagram\.com\/(reel|p|tv)\/([A-Za-z0-9_-]+)/i);
    return m ? "https://www.instagram.com/" + m[1].toLowerCase() + "/" + m[2] + "/" : "";
  }
  function igEmbed(i) {
    var u = reelUrl(i.url);
    if (!u) return "";
    return '<div class="reel-embed"><blockquote class="instagram-media" data-instgrm-permalink="' + esc(u) + '?utm_source=ig_embed" data-instgrm-version="14" style="background:#fff;border:0;margin:0;max-width:540px;min-width:260px;width:100%">' +
      '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(i.legenda || "Ver no Instagram") + "</a></blockquote>" +
      // músicas do catálogo do Instagram ficam mudas fora do app: oferece o vídeo com som lá
      (i.musicaLicenciada ? '<a class="reel-embed__som" href="' + esc(u) + '" target="_blank" rel="noopener">&#128266; Ouvir com som no Instagram</a>' : "") +
      "</div>";
  }
  function loadIgScript() {
    if (window.instgrm && window.instgrm.Embeds) { window.instgrm.Embeds.process(); return; }
    if ($("#ig-embed-js")) return;
    var s = document.createElement("script");
    s.id = "ig-embed-js"; s.async = true; s.src = "https://www.instagram.com/embed.js";
    document.body.appendChild(s);
  }

  /* ---------- avaliações ---------- */
  function renderReviews(data, cfg) {
    var box = $("#reviews");
    if (!box) return;
    var sumBox = $("#reviews-summary");
    var res = (data.resumos || []).filter(function (r) { return r.nota && r.total; });
    if (sumBox && res.length) {
      sumBox.innerHTML = res.map(function (r) {
        var link = safeUrl(r.link);
        return '<div class="rating"><div class="rating__score"><span class="rating__star" aria-hidden="true">★</span>' + esc(r.nota) + '</div>' +
          '<div class="rating__info">' + (r.unidade ? '<span class="eyebrow">' + esc(r.unidade) + "</span>" : "") + "<strong>" + esc(r.total) + " avaliações no " + esc(r.origem || "") + "</strong>" +
          ((r.selos || []).length ? "<ul>" + r.selos.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" : "") +
          (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">Ver todas as avaliações no ' + esc(r.origem || "anúncio") + " →</a>" : "") +
          "</div></div>";
      }).join("");
      sumBox.hidden = false;
    }
    var it = (data.itens || []).filter(function (d) { return d.texto && d.nome && d.autorizado !== false; });
    var empty = $("#reviews-empty");
    if (!it.length) {
      if (empty) {
        empty.hidden = false;
        var g = safeUrl(cfg.googleAvaliacoesLink), ab = safeUrl(cfg.airbnbPerfilLink);
        var acts = $(".actions", empty);
        if (g) acts.insertAdjacentHTML("beforeend", '<a class="btn btn--dark" target="_blank" rel="noopener" href="' + esc(g) + '">Avaliações no Google</a>');
        if (ab) acts.insertAdjacentHTML("beforeend", '<a class="btn btn--dark" target="_blank" rel="noopener" href="' + esc(ab) + '">Avaliações no Airbnb</a>');
      }
      return;
    }
    box.innerHTML = it.map(function (d) {
      var n = Math.max(0, Math.min(5, Math.round(Number(d.nota) || 0)));
      return '<figure class="review reveal' + (String(d.texto).length > 220 ? " review--long" : "") + '">' + (n ? '<div class="stars" aria-label="Nota ' + n + ' de 5">' + "★★★★★".slice(0, n) + "</div>" : "") +
        "<blockquote>“" + esc(d.texto) + "”</blockquote><figcaption>" +
        "<span>" + esc(d.nome) + (d.unidade ? " · " + esc(d.unidade) : "") + (d.origem ? " · " + esc(d.origem) : "") + (d.data ? " · " + esc(d.data) : "") + "</span></figcaption></figure>";
    }).join("");
    observeNew(box);
    var LIMIT = window.innerWidth < 700 ? 3 : 6, figs = $all(".review", box);
    if (figs.length > LIMIT) {
      figs.slice(LIMIT).forEach(function (f) { f.hidden = true; });
      box.insertAdjacentHTML("afterend", '<div class="reviews-more"><button type="button" class="btn btn--dark">Mostrar mais avaliações (' + (figs.length - LIMIT) + ")</button></div>");
      var more = box.nextElementSibling;
      $("button", more).addEventListener("click", function () {
        figs.forEach(function (f) { f.hidden = false; f.classList.add("is-in"); });
        more.remove();
      });
    }
  }

  /* ---------- mapa do entorno ---------- */
  var CAT = { praia: "Praias", passeio: "Passeios", servico: "Serviços" };
  function distText(p, home) {
    if (p.distancia) return p.distancia;                       // distância de carro informada pela anfitriã
    if (home) return "≈ " + km(home, p).toFixed(1).replace(".", ",") + " km em linha reta";
    return "";
  }
  function renderMap(data, cfg) {
    var el = $("#map");
    if (!el || typeof L === "undefined") return;
    var home = hasCoords(cfg.localizacao) ? cfg.localizacao : null;
    var pts = (data.pontos || []).filter(function (p) { return typeof p.lat === "number" && typeof p.lng === "number"; });

    var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    var map = L.map(el, { scrollWheelZoom: false, attributionControl: true, zoomControl: false, dragging: !touch });
    if (touch) {
      // sem isso, quem rola a página com o dedo em cima do mapa fica "preso" nele
      var tip = document.createElement("button");
      tip.type = "button"; tip.className = "map__tip"; tip.textContent = "Toque para mover o mapa";
      el.appendChild(tip);
      var ativar = function () { map.dragging.enable(); tip.hidden = true; };
      tip.addEventListener("click", function (e) { e.stopPropagation(); ativar(); });
      map.on("click", ativar);
      // ao sair da tela, volta a deixar a página rolar livre
      if ("IntersectionObserver" in window) new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting && map.dragging.enabled()) { map.dragging.disable(); tip.hidden = false; }
      }).observe(el);
    }
    L.control.zoom({ zoomInTitle: "Aproximar o mapa", zoomOutTitle: "Afastar o mapa" }).addTo(map);
    // botões de zoom: o Leaflet usa <a href="#">; viram botões de verdade para leitores de tela e teclado
    $all(".leaflet-control-zoom a", el).forEach(function (a) {
      a.setAttribute("role", "button");
      a.setAttribute("aria-label", a.title);
      a.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); a.click(); } });
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    var markers = [], bounds = [];
    if (home) {
      L.marker([home.lat, home.lng], { icon: L.divIcon({ className: "", html: '<div class="pin pin--home"></div>', iconSize: [22, 22], iconAnchor: [11, 11] }), zIndexOffset: 1000 })
        .addTo(map).bindPopup("<strong>" + esc(cfg.nome || "Recanto dos Lírios") + "</strong><br>Os estúdios ficam aqui.");
      bounds.push([home.lat, home.lng]);
    }
    pts.forEach(function (p) {
      p._dist = kmFromText(p.distancia);
      if (p._dist == null && home) p._dist = km(home, p);
      var dir = home ? "https://www.google.com/maps/dir/?api=1&origin=" + home.lat + "," + home.lng + "&destination=" + p.lat + "," + p.lng
        : "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lng;
      var d = distText(p, home);
      var m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "", html: '<div class="pin pin--' + esc(p.categoria) + '"></div>', iconSize: [14, 14], iconAnchor: [7, 7] }) })
        .bindPopup("<strong>" + esc(p.nome) + "</strong><br>" + esc(p.descricao || "") +
          (d ? "<br><em>" + esc(d) + "</em>" : "") +
          '<br><a href="' + dir + '" target="_blank" rel="noopener">Como chegar →</a>');
      m.addTo(map); m._cat = p.categoria; m._p = p;
      markers.push(m); bounds.push([p.lat, p.lng]);
    });
    if (bounds.length) map.fitBounds(bounds, { padding: [30, 30] }); else map.setView([-27.6, -48.6], 11);

    var hint = $("#map-hint");
    if (hint) hint.hidden = !!home;

    // filtros + lista
    var filt = $("#poi-filters"), list = $("#poi-list");
    if (!filt || !list) return;
    var cats = ["todos"].concat(Object.keys(CAT).filter(function (c) { return pts.some(function (p) { return p.categoria === c; }); }));
    var current = "todos", expanded = false, SHORT = window.innerWidth < 700 ? 6 : 8;
    filt.innerHTML = cats.map(function (c) {
      return '<button type="button" data-cat="' + c + '" aria-pressed="' + (c === current) + '">' + (c === "todos" ? "Todos" : CAT[c]) + "</button>";
    }).join("");
    function draw() {
      var shown = markers.filter(function (m) { return current === "todos" || m._cat === current; });
      markers.forEach(function (m) { if (shown.indexOf(m) >= 0) m.addTo(map); else map.removeLayer(m); });
      var sorted = shown.slice().sort(function (a, b) {
        var x = a._p._dist, y = b._p._dist;
        return (x == null ? 999 : x) - (y == null ? 999 : y);
      });
      // a lista começa curta (mais curta no celular)
      var cut = !expanded && sorted.length > SHORT;
      var visible = cut ? sorted.slice(0, SHORT) : sorted;
      list.innerHTML = visible.map(function (m) {
        var p = m._p, d = distText(p, home);
        return '<li><button type="button" data-i="' + markers.indexOf(m) + '"><strong>' + esc(p.nome) + '</strong><span class="poi-meta">' + esc(CAT[p.categoria] || "") + " · " + esc(p.cidade || "") + "</span>" +
          (d ? '<span class="poi-dist">' + esc(d.replace(/^≈ /, "≈ ").replace(" em linha reta", "")) + "</span>" : "") + "</button></li>";
      }).join("") + (cut ? '<li class="poi-more"><button type="button" data-more>Ver todos os ' + sorted.length + " lugares</button></li>" : "");
    }
    filt.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      current = b.getAttribute("data-cat");
      $all("button", filt).forEach(function (x) { x.setAttribute("aria-pressed", x === b); });
      draw();
    });
    list.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.hasAttribute("data-more")) { expanded = true; draw(); return; }
      var m = markers[+b.getAttribute("data-i")];
      map.setView(m.getLatLng(), 14); m.openPopup();
      if (window.innerWidth < 900) el.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    draw();
  }

  /* ---------- página de passeios: cartões com foto e crédito ---------- */
  function credit(c) {
    if (!c || !c.autor) return "";
    var lic = c.licencaUrl ? '<a href="' + esc(safeUrl(c.licencaUrl)) + '" target="_blank" rel="noopener license">' + esc(c.licenca) + "</a>" : esc(c.licenca || "");
    var autor = c.pagina ? '<a href="' + esc(safeUrl(c.pagina)) + '" target="_blank" rel="noopener">' + esc(c.autor) + "</a>" : esc(c.autor);
    return '<small class="credit">Foto: ' + autor + (lic ? " · " + lic : "") + " · Wikimedia Commons</small>";
  }
  function renderAttractions(data, cfg) {
    $all("[data-regiao]").forEach(function (box) {
      var reg = box.getAttribute("data-regiao");
      var pts = (data.pontos || []).filter(function (p) { return p.regiao === reg && p.imagem; });
      var home = hasCoords(cfg.localizacao) ? cfg.localizacao : null;
      box.innerHTML = pts.map(function (p) {
        var img = safeUrl(p.imagem), d = distText(p, home);
        var link = "https://www.google.com/maps/search/?api=1&query=" + p.lat + "," + p.lng;
        return '<li class="reveal"><figure>' + (img ? '<img src="' + esc(img) + '"' + srcsetPasseio(img) + ' alt="' + esc(p.imagemAlt || p.nome + ", " + p.cidade) + '" loading="lazy">' : "") +
          "<figcaption>" + credit(p.credito) + "</figcaption></figure>" +
          '<span class="city">' + esc(p.cidade || "") + (d ? " · " + esc(d) : "") + "</span><h3>" + esc(p.nome) + "</h3><p>" + esc(p.descricao || "") + "</p>" +
          '<a class="link-arrow" target="_blank" rel="noopener" href="' + esc(link) + '">Ver no mapa</a></li>';
      }).join("");
      observeNew(box);
    });
    var tab = $("#distancias");
    if (tab) {
      var rows = (data.pontos || []).filter(function (p) { return p.distancia; })
        .sort(function (a, b) { return kmFromText(a.distancia) - kmFromText(b.distancia); });
      tab.innerHTML = rows.map(function (p) {
        return "<li><span>" + esc(p.nome) + ' <small class="muted">' + esc(p.cidade || "") + "</small></span><span>" + esc(p.distancia) + "</span></li>";
      }).join("");
    }
  }

  /* ---------- formulário de contato (abre o WhatsApp com a mensagem pronta) ---------- */
  function formToMessage(form, cfg) {
    var f = form.elements, lines = ["Olá! Vim pelo site do " + (cfg.nome || "Recanto dos Lírios") + "."];
    function v(n) { return f[n] && f[n].value ? f[n].value.trim() : ""; }
    if (v("estudios")) lines.push("Estúdios: " + v("estudios"));
    var e = v("entrada"), s = v("saida");
    if (e || s) lines.push("Datas: " + (e ? fmtDate(new Date(e + "T12:00")) : "?") + " a " + (s ? fmtDate(new Date(s + "T12:00")) : "?"));
    if (v("hospedes")) lines.push("Hóspedes: " + v("hospedes"));
    if (v("nome")) lines.push("Nome: " + v("nome"));
    if (v("mensagem")) lines.push(v("mensagem"));
    return lines.join("\n");
  }
  function openWhatsApp(url) {
    var w = window.open(url, "_blank", "noopener");
    if (!w) location.href = url;
  }
  function forms(cfg) {
    $all("form[data-wa-form]").forEach(function (form) {
      var status = $(".form__status", form);
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var e1 = form.elements.entrada, s1 = form.elements.saida;
        if (e1 && s1 && e1.value && s1.value && s1.value <= e1.value) {
          status.className = "form__status err"; status.textContent = "A data de saída precisa ser depois da data de entrada."; return;
        }
        openWhatsApp(waLink(cfg, formToMessage(form, cfg)));
        status.className = "form__status ok";
        status.textContent = "Abrimos o WhatsApp com a sua mensagem pronta. É só tocar em enviar. Lembre: é uma consulta, e não uma reserva confirmada.";
      });
    });
    // datas mínimas = hoje
    var today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    $all('input[type="date"]').forEach(function (i) { i.min = today.toISOString().slice(0, 10); });
  }

  /* ---------- carrosséis do celular: pontinhos mostram que dá para deslizar ---------- */
  function swipeDots() {
    $all(".manifesto__cols").forEach(function (box) {
      var items = box.children; if (items.length < 2) return;
      var dots = document.createElement("div");
      dots.className = "swipe-dots"; dots.setAttribute("aria-hidden", "true");
      for (var i = 0; i < items.length; i++) dots.appendChild(document.createElement("span"));
      box.parentNode.insertBefore(dots, box.nextSibling);
      function mark() {
        var w = items[0].getBoundingClientRect().width || 1, n = Math.round(box.scrollLeft / w);
        if (box.scrollLeft + box.clientWidth >= box.scrollWidth - 4) n = items.length - 1; // chegou ao fim
        $all("span", dots).forEach(function (d, j) { d.classList.toggle("on", j === n); });
      }
      box.addEventListener("scroll", mark, { passive: true }); mark();
    });
  }
  /* fotos dos passeios: versão de 800 px para o celular (arquivo-800.jpg ao lado do original) */
  function srcsetPasseio(src) {
    return /\/assets\/img\/passeios\/[^/]+\.jpg$/.test(src)
      ? ' srcset="' + esc(src.replace(/\.jpg$/, "-800.jpg")) + ' 800w, ' + esc(src) + ' 1600w" sizes="(max-width: 800px) 100vw, 50vw"' : "";
  }

  /* ---------- inicialização ---------- */
  var ready = getJSON("/content/config.json").catch(function () { return {}; });
  window.AC = { getJSON: getJSON, esc: esc, safeUrl: safeUrl, waLink: waLink, fmtDate: fmtDate, loadEstudio: loadEstudio, config: ready, reveals: reveals, $: $, $all: $all, igEmbed: igEmbed, loadIgScript: loadIgScript };

  document.addEventListener("DOMContentLoaded", function () {
    header(); reveals(); swipeDots();
    var y = $("#year"); if (y) y.textContent = new Date().getFullYear();
    ready.then(function (cfg) {
      applyConfig(cfg);
      floatingWhatsApp(cfg);
      forms(cfg);
      if ($("#stays-list")) loadEstudio().then(renderStay).catch(console.error);
      if ($("#reels")) getJSON("/content/reels.json").then(function (d) { renderReels(d, cfg); }).catch(console.error);
      if ($("#reviews")) getJSON("/content/depoimentos.json").then(function (d) { renderReviews(d, cfg); }).catch(console.error);
      if ($("#map") || $("[data-regiao]") || $("#distancias")) getJSON("/content/entorno.json").then(function (d) { renderMap(d, cfg); renderAttractions(d, cfg); }).catch(console.error);
    });
  });
})();
