/* WWFRANCE : interactions. Le contenu reste lisible sans JavaScript. */
(function () {
  var d = document, root = d.documentElement;
  var calme = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  /* ---------- en-tête : ombre au défilement, menu mobile ---------- */
  var head = d.querySelector('header.site');
  var burger = d.querySelector('.burger');
  function onScroll() { if (head) { head.classList.toggle('scrolled', window.scrollY > 8); root.style.setProperty('--hh', head.getBoundingClientRect().bottom + 'px'); } }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (burger && head) {
    burger.addEventListener('click', function () {
      var open = head.classList.toggle('open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      d.body.classList.toggle('lock', open);
    });
    head.querySelectorAll('nav.main a').forEach(function (a) {
      a.addEventListener('click', function () { head.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); d.body.classList.remove('lock'); });
    });
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && head.classList.contains('open')) { burger.click(); burger.focus(); }
    });
  }

  /* ---------- apparitions au défilement ---------- */
  var cibles = d.querySelectorAll('.card, .offer, .steps>div, .chips a, .band .grid>div, .cta, details, .prose h2, .prose table, .note, .split-title');
  var groupes = new Map();
  cibles.forEach(function (el) {
    el.classList.add('reveal');
    var p = el.parentElement, i = groupes.get(p) || 0;
    groupes.set(p, i + 1);
    el.style.setProperty('--i', Math.min(i, 6));
  });
  if ('IntersectionObserver' in window && !calme) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    cibles.forEach(function (el) { io.observe(el); });
  } else {
    cibles.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- chiffres qui défilent ---------- */
  var compteurs = d.querySelectorAll('[data-count]');
  function compte(el) {
    var fin = parseFloat(el.getAttribute('data-count')), dec = (el.getAttribute('data-count').split('.')[1] || '').length;
    var suf = el.getAttribute('data-suffix') || '', t0 = null, duree = 1100;
    function pas(t) {
      if (!t0) t0 = t;
      var k = Math.min((t - t0) / duree, 1), v = fin * (1 - Math.pow(1 - k, 3));
      el.textContent = v.toFixed(dec).replace('.', ',') + suf;
      if (k < 1) requestAnimationFrame(pas);
    }
    requestAnimationFrame(pas);
  }
  if ('IntersectionObserver' in window && !calme) {
    var io2 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { compte(e.target); io2.unobserve(e.target); } });
    }, { threshold: 0.6 });
    compteurs.forEach(function (el) { io2.observe(el); });
  }

  /* ---------- plaque : date de fin calculée (aujourd'hui + 4 mois) ---------- */
  var fin = d.querySelector('[data-fin]');
  if (fin) {
    var n = new Date(); n.setMonth(n.getMonth() + 4);
    var ts = fin.querySelectorAll('tspan');
    if (ts.length === 2) { ts[0].textContent = String(n.getMonth() + 1).padStart(2, '0'); ts[1].textContent = String(n.getFullYear()).slice(2); }
  }

  /* ---------- plaque : légère inclinaison au survol ---------- */
  var stage = d.querySelector('.plate-stage'), pl = d.querySelector('.hero-plate');
  if (stage && pl && !calme && window.matchMedia('(hover: hover)').matches) {
    stage.parentElement.addEventListener('mousemove', function (e) {
      var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      pl.style.transform = 'rotateY(' + (x * 14) + 'deg) rotateX(' + (-y * 10) + 'deg)';
    });
    stage.parentElement.addEventListener('mouseleave', function () { pl.style.transform = ''; });
  }

  /* ---------- estimateur de l'accueil ---------- */
  var form = d.getElementById('demarrer');
  if (form) {
    var FRAIS = { ww: 69, plaques: 99, import: 189 }, TAXES = 13.76;
    var NOMS = { ww: 'Certificat WW seul', plaques: 'WW + plaques roses', import: 'Import complet' };
    var pays = form.querySelector('[name=pays]'), formule = form.elements.formule;
    var out = form.querySelector('.estimate'), total = form.querySelector('[data-total]');
    var lignes = form.querySelector('[data-lignes]'), pieces = form.querySelector('[data-pieces]');
    var eur = function (v) { return v.toFixed(2).replace('.', ',').replace(',00', '') + ' €'; };
    var anim = null;
    function majTotal(v) {
      if (calme || !total.dataset.v) { total.textContent = eur(v); total.dataset.v = v; return; }
      var de = parseFloat(total.dataset.v), t0 = null; total.dataset.v = v;
      cancelAnimationFrame(anim);
      (function pas(t) {
        if (!t0) t0 = t;
        var k = Math.min((t - t0) / 420, 1), x = de + (v - de) * (1 - Math.pow(1 - k, 3));
        total.textContent = eur(Math.round(x * 100) / 100);
        if (k < 1) anim = requestAnimationFrame(pas);
      })(performance.now());
    }
    function maj() {
      var o = pays.options[pays.selectedIndex], zone = o.getAttribute('data-zone'), f = formule.value;
      majTotal(FRAIS[f] + TAXES);
      lignes.innerHTML = '<li><span>Frais WWFRANCE, ' + NOMS[f] + '</span><b>' + eur(FRAIS[f]) + '</b></li>' +
        '<li><span>Taxes de l\'État au stade du WW</span><b>13,76 €</b></li>' +
        (f === 'import' ? '<li class="sub"><span>Taxe régionale et malus éventuels, réglés à la carte grise définitive</span><b>selon le véhicule</b></li>' : '');
      var l = ['Certificat d\'immatriculation étranger', 'Facture ou certificat de cession', 'Pièce d\'identité et justificatif de domicile'];
      if (zone === 'ue') l.push('Demande de quitus fiscal (on vous aide à la faire)');
      else if (zone === 'hors') l.push('Certificat 846 A des douanes');
      else l.push('Quitus fiscal (achat dans l\'UE) ou 846 A (hors UE)');
      l.push(o.getAttribute('data-coc') === 'rti' ? 'Réception à titre isolé : on vous guide' : 'Certificat de conformité (COC)');
      pieces.innerHTML = l.map(function (x) { return '<li>' + x + '</li>'; }).join('');
      out.classList.remove('pulse'); void out.offsetWidth; out.classList.add('pulse');
    }
    pays.addEventListener('change', maj); Array.prototype.forEach.call(formule, function (r) { r.addEventListener('change', maj); }); maj();
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      location.href = '/demarrer/?pays=' + encodeURIComponent(pays.value) + '&formule=' + encodeURIComponent(formule.value);
    });
    d.querySelectorAll('[data-formule]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        formule.value = a.getAttribute('data-formule'); maj();
        form.scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'center' });
        form.classList.remove('flash'); void form.offsetWidth; form.classList.add('flash');
      });
    });
  }

  /* ---------- WhatsApp : libellé visible quelques secondes ---------- */
  var wa = d.querySelector('.wa-float');
  if (wa && !calme && window.innerWidth > 700) { setTimeout(function () { wa.classList.add('peek'); setTimeout(function () { wa.classList.remove('peek'); }, 4000); }, 2200); }

  /* ---------- barre d'action mobile : masquée quand le formulaire est visible ---------- */
  var mbar = d.querySelector('.mbar');
  if (mbar && 'IntersectionObserver' in window) {
    var vus = new Set();
    var io3 = new IntersectionObserver(function (es) {
      es.forEach(function (e) { e.isIntersecting ? vus.add(e.target) : vus.delete(e.target); });
      mbar.classList.toggle('hide', vus.size > 0 || window.scrollY < 300);
    });
    d.querySelectorAll('#demarrer, footer.site, .aside .card.strong').forEach(function (el) { io3.observe(el); });
    window.addEventListener('scroll', function () { mbar.classList.toggle('hide', vus.size > 0 || window.scrollY < 300); }, { passive: true });
  }

  /* ---------- guides : progression de lecture et sommaire actif ---------- */
  var prose = d.querySelector('.prose'), bar = d.querySelector('.progress i');
  if (prose && bar) {
    var liens = d.querySelectorAll('.toc a'), titres = Array.prototype.map.call(liens, function (a) { return d.getElementById(a.getAttribute('href').slice(1)); });
    var tic = false;
    function lecture() {
      tic = false;
      var r = prose.getBoundingClientRect(), h = r.height - window.innerHeight * 0.6;
      bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, -r.top / (h > 0 ? h : 1))) + ')';
      var actif = 0;
      titres.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < window.innerHeight * 0.3) actif = i; });
      liens.forEach(function (a, i) { a.classList.toggle('on', i === actif); });
    }
    window.addEventListener('scroll', function () { if (!tic) { tic = true; requestAnimationFrame(lecture); } }, { passive: true });
    lecture();
  }

  /* ---------- questions fréquentes : ouverture en douceur ---------- */
  if (!calme) d.querySelectorAll('details').forEach(function (det) {
    var s = det.querySelector('summary'), p = det.querySelector('p');
    if (!s || !p) return;
    s.addEventListener('click', function (e) {
      e.preventDefault();
      if (det.open) {
        var h = p.offsetHeight;
        p.animate([{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 200, easing: 'cubic-bezier(.2,0,0,1)' })
          .onfinish = function () { det.open = false; };
        det.classList.remove('ouvert');
      } else {
        det.open = true; det.classList.add('ouvert');
        var h2 = p.offsetHeight;
        p.animate([{ height: '0px', opacity: 0 }, { height: h2 + 'px', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,0,0,1)' });
      }
    });
    if (det.open) det.classList.add('ouvert');
  });
})();

/* ---------- pop-up de réduction : affichée une seule fois, après 3 min cumulées sur le site ---------- */
(function () {
  var P = window.WWF_PROMO;
  if (!P || !P.actif || /^\/(demarrer|espace-dossiers)\//.test(location.pathname)) return;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  if (ls.get('wwf-promo-vu') || ls.get('wwf-promo')) return;
  var t = +ls.get('wwf-t') || 0;
  var iv = setInterval(function () {
    if (document.visibilityState !== 'visible') return;
    t += 1; if (t % 5 === 0) ls.set('wwf-t', t);
    if (t >= P.delai) { clearInterval(iv); ouvrir(); }
  }, 1000);

  function ouvrir() {
    if (ls.get('wwf-promo-vu')) return;
    ls.set('wwf-promo-vu', '1');
    var d = document.createElement('dialog');
    d.className = 'promo';
    d.setAttribute('aria-labelledby', 'promo-t');
    d.innerHTML =
      '<button type="button" class="promo-x" aria-label="Fermer"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
      '<div class="promo-plate" aria-hidden="true"><span>-' + P.montant + ' €</span></div>' +
      '<h2 id="promo-t">' + P.montant + ' € offerts sur votre démarche</h2>' +
      '<p>Vous préparez votre import ? Profitez de ' + P.montant + ' € de réduction sur votre dossier WW, valable une fois.</p>' +
      '<div class="promo-code"><span>Votre code</span><b>' + P.code + '</b><button type="button" class="link" data-copier>Copier</button></div>' +
      '<a class="btn pink big wide" href="/demarrer/" data-prendre>Profiter de la réduction</a>' +
      '<button type="button" class="link promo-non">Non merci</button>' +
      '<p class="promo-note">Le code est déjà appliqué si vous commencez votre demande maintenant.</p>';
    document.body.appendChild(d);
    var garder = function () { ls.set('wwf-promo', P.code); };
    var fermer = function () { d.classList.add('sort'); setTimeout(function () { d.close(); d.remove(); }, 200); };
    d.querySelector('.promo-x').onclick = fermer;
    d.querySelector('.promo-non').onclick = fermer;
    d.querySelector('[data-prendre]').addEventListener('click', garder);
    d.querySelector('[data-copier]').onclick = function () {
      garder(); var b = this;
      (navigator.clipboard ? navigator.clipboard.writeText(P.code) : Promise.reject()).then(function () { b.textContent = 'Copié'; }, function () { b.textContent = P.code; });
    };
    d.addEventListener('click', function (e) { if (e.target === d) fermer(); });
    d.addEventListener('cancel', function (e) { e.preventDefault(); fermer(); });
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }
})();
