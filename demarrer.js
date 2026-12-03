/* WWFRANCE : parcours de demande (véhicule, titulaire, mandat, paiement, puis pièces). */
(function () {
  var d = document, form = d.getElementById('funnel');
  if (!form) return;
  var CFG = window.WWF_CONFIG || {};
  var DEMO = !CFG.paiement_url;
  var FRAIS = { ww: 69, plaques: 99, import: 189 }, TAXES = 13.76;
  var NOMS = { ww: 'Certificat WW seul', plaques: 'WW + plaques roses', import: 'Import complet' };
  var KEY = 'wwf-demande-v1', MAXO = 10 * 1024 * 1024;
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var etape = 1, fichiers = {}, signe = false, paye = false;
  var P_MANDAT = 3, P_PAIEMENT = 4, P_PIECES = 5;
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var eur = function (v) { return v.toFixed(2).replace('.', ',').replace(',00', '') + ' €'; };
  var val = function (n) { var el = form.elements[n]; if (!el) return ''; if (el.length && el[0] && el[0].type === 'radio') { var c = $$('[name="' + n + '"]:checked', form)[0]; return c ? c.value : ''; } return el.type === 'checkbox' ? el.checked : (el.value || '').trim(); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  if (DEMO) $$('[data-demo]').forEach(function (e) { e.hidden = false; });
  if (CFG.paiement_mode === 'test') { var tn = $('[data-demo]'); if (tn) { tn.innerHTML = '<b>Paiement en mode test.</b> Aucun débit réel : carte 4242 4242 4242 4242, date future et code quelconques.'; tn.hidden = false; } }

  /* ---------- brouillon ---------- */
  function sauver() {
    var o = {};
    $$('input,select', form).forEach(function (el) {
      if (!el.name || el.type === 'file') return;
      if (el.type === 'radio') { if (el.checked) o[el.name] = el.value; }
      else if (el.type === 'checkbox') o[el.name] = el.checked;
      else o[el.name] = el.value;
    });
    o._etape = etape;
    o._paye = paye;
    try { o._num = sessionStorage.getItem('wwf-num') || ''; } catch (e) {}
    o._plus_tard = Object.keys(plusTard);
    try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
    var s = $('[data-saved]'); s.classList.remove('flash'); void s.offsetWidth; s.classList.add('flash');
  }
  var plusTard = {};
  function charger() {
    var o = null;
    try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    var q = new URLSearchParams(location.search);
    o = o || {};
    if (q.get('formule')) o.formule = q.get('formule');
    if (q.get('pays')) o.pays = q.get('pays');
    Object.keys(o).forEach(function (n) {
      if (n.charAt(0) === '_') return;
      $$('[name="' + n + '"]', form).forEach(function (el) {
        if (el.type === 'radio') el.checked = el.value === o[n];
        else if (el.type === 'checkbox') { if (!/^ok_/.test(n)) el.checked = !!o[n]; }
        else el.value = o[n];
      });
    });
    (o._plus_tard || []).forEach(function (k) { plusTard[k] = true; });
    if (o._num) { try { if (!sessionStorage.getItem('wwf-num')) sessionStorage.setItem('wwf-num', o._num); } catch (e) {} }
    if (o._paye) { paye = true; return P_PIECES; }
    /* la signature n'est pas gardée : on reprend au plus tard au mandat */
    return o._etape && o._etape <= P_MANDAT ? o._etape : 1;
  }

  /* ---------- pièces demandées ---------- */
  function pieces() {
    var opt = form.elements.pays.options[form.elements.pays.selectedIndex];
    var zone = opt ? opt.getAttribute('data-zone') : '?', coc = opt ? opt.getAttribute('data-coc') : 'coc';
    var f = val('formule'), soc = val('type') === 'societe';
    var l = [
      { id: 'identite', t: "Pièce d'identité du titulaire", h: 'Carte d\'identité (recto et verso) ou passeport en cours de validité.', req: 1 },
      { id: 'permis', t: 'Permis de conduire', h: 'Recto et verso.', req: 1 },
      { id: 'domicile', t: 'Justificatif de domicile de moins de 6 mois', h: 'Facture d\'énergie, d\'internet, avis d\'imposition, quittance de loyer.', req: 1 },
      { id: 'cert_etr', t: "Certificat d'immatriculation étranger", h: 'Toutes les parties, recto et verso (en Allemagne, partie I et partie II).', req: 1 },
      { id: 'propriete', t: "Facture d'achat ou certificat de cession", h: 'Au nom du titulaire, avec la date de vente.', req: 1 }
    ];
    if (soc) l.push({ id: 'kbis', t: 'Extrait Kbis de moins de 2 ans', h: 'Pour une immatriculation au nom de la société.', req: 1 });
    if (zone === 'ue') l.push({ id: 'fiscal', t: 'Quitus fiscal ou preuve de sa demande', h: f === 'import' ? 'Pas encore fait ? Cochez « plus tard » : on le demande avec vous.' : 'Le récépissé de la demande suffit pour obtenir le WW.', req: 1, later: f === 'import' });
    else if (zone === 'hors') l.push({ id: 'fiscal', t: 'Certificat 846 A des douanes', h: 'Délivré par les douanes après dédouanement du véhicule.', req: 1 });
    else l.push({ id: 'fiscal', t: 'Quitus fiscal (achat dans l\'UE) ou 846 A (hors UE)', h: 'Le justificatif fiscal qui correspond à votre achat.', req: 1, later: f === 'import' });
    if (coc === 'rti') l.push({ id: 'coc', t: "Documents d'homologation", h: 'Réception à titre isolé : on vous guide pour la constituer. Vous pouvez l\'envoyer plus tard.', req: 0, later: 1 });
    else l.push({ id: 'coc', t: 'Certificat de conformité européen (COC)', h: 'Nécessaire pour la carte grise définitive. Vous pouvez l\'envoyer plus tard.', req: 0, later: 1 });
    if (ageAns() >= 4) l.push({ id: 'ct', t: 'Contrôle technique de moins de 6 mois', h: 'Pour la carte grise définitive, pas pour le WW.', req: 0, later: 1 });
    return l;
  }
  function ageAns() { var v = val('date_1ere'); if (!v) return 0; return (Date.now() - new Date(v).getTime()) / 31557600000; }

  var ICO_DOC = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
  var ICO_UP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg>';
  var ICO_CAM = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  var ICO_OK = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  function rendrePieces() {
    var box = $('[data-docs]'), l = pieces();
    box.innerHTML = l.map(function (p) {
      return '<div class="doc" data-doc="' + p.id + '">' +
        '<div class="doc-top"><div class="doc-ic">' + ICO_DOC + '</div><div class="doc-tx"><b>' + p.t + '</b><small>' + p.h + '</small></div>' +
        '<span class="tag ' + (p.req ? 'req' : 'opt') + '">' + (p.req ? 'Obligatoire' : 'Facultatif pour le WW') + '</span><span class="doc-ok" aria-hidden="true">' + ICO_OK + '</span></div>' +
        '<div class="drop" tabindex="-1"><input type="file" id="f-' + p.id + '" accept="image/jpeg,image/png,image/heic,application/pdf" multiple hidden>' +
        '<label for="f-' + p.id + '" class="drop-btn">' + ICO_UP + 'Choisir un fichier</label>' +
        '<label class="drop-btn cam">' + ICO_CAM + 'Prendre une photo<input type="file" accept="image/*" capture="environment" hidden></label>' +
        '<span class="drop-hint">ou glissez-le ici</span></div>' +
        '<ul class="files"></ul>' +
        (p.later ? '<label class="check small"><input type="checkbox" data-later' + (plusTard[p.id] ? ' checked' : '') + '><span>Je l\'enverrai plus tard</span></label>' : '') +
        '</div>';
    }).join('');
    $$('.doc', box).forEach(function (el) {
      var id = el.getAttribute('data-doc');
      $$('input[type=file]', el).forEach(function (inp) { inp.addEventListener('change', function () { ajouter(id, inp.files); inp.value = ''; }); });
      var zone = $('.drop', el);
      ['dragenter', 'dragover'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { el.addEventListener(ev, function (e) { e.preventDefault(); if (ev === 'drop' || !el.contains(e.relatedTarget)) zone.classList.remove('over'); }); });
      el.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) ajouter(id, e.dataTransfer.files); });
      var lt = $('[data-later]', el);
      if (lt) lt.addEventListener('change', function () { if (lt.checked) plusTard[id] = true; else delete plusTard[id]; majPieces(); sauver(); });
      afficherFichiers(id);
    });
    majPieces();
  }
  function ajouter(id, liste) {
    fichiers[id] = fichiers[id] || [];
    Array.prototype.forEach.call(liste, function (f) {
      var okType = /^(image\/(jpeg|png|heic|heif)|application\/pdf)$/.test(f.type) || /\.(pdf|jpe?g|png|heic)$/i.test(f.name);
      var o = { f: f, nom: f.name, taille: f.size, err: !okType ? 'Format non accepté (PDF, JPG, PNG)' : f.size > MAXO ? 'Fichier trop lourd (10 Mo maximum)' : '', p: 0 };
      if (!o.err && /^image\//.test(f.type)) o.url = URL.createObjectURL(f);
      fichiers[id].push(o);
      if (!o.err) envoyer(id, o);
    });
    afficherFichiers(id); majPieces();
  }
  /* ---------- contrôle qualité des photos (dans le navigateur, rien n'est envoyé) ---------- */
  var SEUIL = { flou: 150, sombre: 70, clair: 215, reflet: 0.015, cote: 1000 }; // réglages à affiner sur de vraies photos
  function analyser(id, o) {
    if (!/^image\/(jpeg|png|webp)$/.test(o.f.type) || !window.createImageBitmap) { o.q = { etat: 'na' }; return; }
    o.q = { etat: 'encours' };
    createImageBitmap(o.f).then(function (bm) {
      var W = bm.width, H = bm.height, k = Math.min(1, 640 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
      var c = d.createElement('canvas'); c.width = w; c.height = h;
      var cx2 = c.getContext('2d', { willReadFrequently: true }); cx2.drawImage(bm, 0, 0, w, h);
      var px = cx2.getImageData(0, 0, w, h).data, n = w * h, g = new Float32Array(n), somme = 0, brule = 0;
      for (var i = 0; i < n; i++) { var v = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]; g[i] = v; somme += v; if (v >= 253) brule++; }
      var ls = 0, lq = 0, m = 0;
      for (var y = 1; y < h - 1; y++) for (var x = 1; x < w - 1; x++) { var j = y * w + x, l = 4 * g[j] - g[j - 1] - g[j + 1] - g[j - w] - g[j + w]; ls += l; lq += l * l; m++; }
      var nettete = m ? lq / m - Math.pow(ls / m, 2) : 0, lum = somme / n, reflet = brule / n, pb = [];
      if (nettete < SEUIL.flou) pb.push('Photo floue : tenez le téléphone immobile et faites la mise au point sur le texte.');
      if (lum < SEUIL.sombre) pb.push('Trop sombre : photographiez près d\'une fenêtre ou avec plus de lumière.');
      else if (lum > SEUIL.clair) pb.push('Surexposée : le texte risque d\'être illisible, évitez le flash.');
      if (reflet > SEUIL.reflet && lum <= SEUIL.clair) pb.push('Reflet sur le document : inclinez-le légèrement ou coupez le flash.');
      if (Math.max(W, H) < SEUIL.cote) pb.push('Résolution faible (' + W + ' × ' + H + ' px) : rapprochez-vous ou utilisez l\'appareil photo.');
      o.q = { etat: pb.length ? 'warn' : 'ok', pb: pb, mesures: { nettete: Math.round(nettete), lumiere: Math.round(lum), reflet: Math.round(reflet * 1000) / 10, w: W, h: H } };
      if (bm.close) bm.close();
      majQualite(o);
      afficherFichiers(id); majPieces();
    }).catch(function () { o.q = { etat: 'na' }; afficherFichiers(id); });
  }

  function appel(corps) {
    return fetch(CFG.depot_url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.erreur || 'serveur'); return j; }); });
  }
  function majQualite(o) {
    if (!CFG.depot_url || !o.sid || !o.q || o.q.etat === 'encours') return;
    appel({ action: 'qualite', dossier: numero(), id: o.sid, qualite: { etat: o.q.etat, problemes: o.q.pb || [], mesures: o.q.mesures || null } }).catch(function () {});
  }

  function envoyer(id, o) {
    analyser(id, o);
    if (CFG.depot_url) {
      var fd = new FormData(); fd.append('piece', id); fd.append('fichier', o.f); fd.append('dossier', numero());
      var x = new XMLHttpRequest(); x.open('POST', CFG.depot_url);
      x.upload.onprogress = function (e) { if (e.lengthComputable) { o.p = e.loaded / e.total; afficherFichiers(id); } };
      x.onload = function () {
        var r = {}; try { r = JSON.parse(x.responseText); } catch (e) {}
        if (x.status < 300 && r.id) { o.p = 1; o.sid = r.id; majQualite(o); }
        else o.err = r.erreur ? 'Refusé : ' + r.erreur : 'Échec de l\'envoi, réessayez';
        afficherFichiers(id); majPieces();
      };
      x.onerror = function () { o.err = 'Échec de l\'envoi, réessayez'; afficherFichiers(id); majPieces(); };
      x.send(fd);
    } else {
      (function pas() { o.p = Math.min(1, o.p + 0.12 + Math.random() * 0.18); afficherFichiers(id); majPieces(); if (o.p < 1) setTimeout(pas, calme ? 0 : 110); })();
    }
  }
  function retirer(o) { if (CFG.depot_url && o && o.sid) appel({ action: 'retirer', dossier: numero(), id: o.sid }).catch(function () {}); }
  function afficherFichiers(id) {
    var el = $('[data-doc="' + id + '"]'); if (!el) return;
    var ul = $('.files', el), l = fichiers[id] || [];
    ul.innerHTML = l.map(function (o, i) {
      var th = o.url ? '<img src="' + o.url + '" alt="">' : '<span class="pdf">' + (/\.pdf$/i.test(o.nom) ? 'PDF' : 'DOC') + '</span>';
      var q = o.q || {}, qh = '';
      if (!o.err && q.etat === 'ok') qh = '<span class="q ok">' + ICO_OK + 'Netteté et lumière correctes</span>';
      else if (!o.err && q.etat === 'encours') qh = '<span class="q run">Analyse de la photo…</span>';
      else if (!o.err && q.etat === 'warn') qh = '<span class="q warn"><b>Qualité insuffisante</b>' + q.pb.map(function (t) { return '<span>' + t + '</span>'; }).join('') + '<span class="q-act"><button type="button" class="link" data-redo="' + i + '">Reprendre la photo</button><button type="button" class="link muted-link" data-keep="' + i + '">Garder quand même</button></span></span>';
      else if (!o.err && q.etat === 'garde') qh = '<span class="q kept">Qualité signalée au conseiller</span>';
      return '<li' + (q.mesures ? ' data-m="' + esc(JSON.stringify(q.mesures)) + '"' : '') + ' class="' + (o.err ? 'bad' : o.p >= 1 ? 'done' : 'up') + (q.etat === 'warn' ? ' warn' : '') + '">' + th +
        '<span class="fn"><b>' + esc(o.nom) + '</b><small>' + (o.err || (o.p >= 1 ? (Math.max(1, Math.round(o.taille / 1024))) + ' Ko, prêt' : 'Envoi… ' + Math.round(o.p * 100) + ' %')) + '</small>' +
        (o.err || o.p >= 1 ? '' : '<i class="pg"><i style="width:' + Math.round(o.p * 100) + '%"></i></i>') + '</span>' +
        '<button type="button" class="rm" data-rm="' + i + '" aria-label="Retirer ' + esc(o.nom) + '">&times;</button>' + qh + '</li>';
    }).join('');
    $$('[data-keep]', ul).forEach(function (b) { b.addEventListener('click', function () { var o = l[+b.getAttribute('data-keep')]; o.q.etat = 'garde'; majQualite(o); afficherFichiers(id); majPieces(); }); });
    $$('[data-redo]', ul).forEach(function (b) {
      b.addEventListener('click', function () {
        var o = l.splice(+b.getAttribute('data-redo'), 1)[0];
        if (o && o.url) URL.revokeObjectURL(o.url);
        retirer(o);
        afficherFichiers(id); majPieces();
        var cam = $('.drop-btn.cam input', el), std = $('#f-' + id);
        (cam && getComputedStyle(cam.parentElement).display !== 'none' ? cam : std).click();
      });
    });
    $$('[data-rm]', ul).forEach(function (b) {
      b.addEventListener('click', function () { var o = l.splice(+b.getAttribute('data-rm'), 1)[0]; if (o && o.url) URL.revokeObjectURL(o.url); retirer(o); afficherFichiers(id); majPieces(); });
    });
  }
  function pret(p) { var l = fichiers[p.id] || []; return l.some(function (o) { return !o.err && o.p >= 1; }); }
  function majPieces() {
    var l = pieces(), n = 0;
    l.forEach(function (p) {
      var ok = pret(p), el = $('[data-doc="' + p.id + '"]');
      if (ok || (p.later && plusTard[p.id]) || !p.req && ok) n++;
      if (el) { if (ok || plusTard[p.id]) el.classList.remove('shake'); el.classList.toggle('ok', ok); el.classList.toggle('later', !ok && !!plusTard[p.id]); }
    });
    var req = l.filter(function (p) { return p.req; }).length;
    var nreq = l.filter(function (p) { return p.req && (pret(p) || (p.later && plusTard[p.id])); }).length;
    $('[data-docs-count]').textContent = nreq; $('[data-docs-total]').textContent = req;
    $('[data-docs-bar]').style.width = (req ? nreq / req * 100 : 0) + '%';
  }

  /* ---------- résumé ---------- */
  function majResume() {
    var f = val('formule') || 'plaques', tot = FRAIS[f] + TAXES - remise();
    $('[data-sum]').innerHTML = '<li><span>' + NOMS[f] + '</span><b>' + eur(FRAIS[f]) + '</b></li>' +
      '<li><span>Taxes de l\'État (taxe fixe et acheminement)</span><b>13,76 €</b></li>' +
      (f !== 'ww' ? '<li><span>Livraison des plaques</span><b>incluse</b></li>' : '') +
      (val('marque') ? '<li class="veh"><span>' + esc(val('marque') + ' ' + val('modele')) + '</span><b>' + esc(val('pays')) + '</b></li>' : '');
    $('[data-sum-total]').textContent = eur(tot);
    $('[data-sum-note]').hidden = f !== 'import';
    $('[data-ct]').hidden = ageAns() < 4;
    $('[data-livraison]').hidden = f === 'ww';
    $('[data-autre-adresse]').hidden = !!val('meme_adresse');
    $('[data-societe]').hidden = val('type') !== 'societe';
    return tot;
  }

  /* ---------- validation ---------- */
  var REGLES = {
    vin: function (v) { return /^[A-HJ-NPR-Z0-9]{17}$/i.test(v) || 'Le numéro VIN compte 17 caractères, sans I, O ni Q.'; },
    email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'Adresse e-mail incomplète.'; },
    tel: function (v) { return /^(\+33\s?|0)[67](\s?\d{2}){4}$/.test(v.replace(/[.\-]/g, ' ').replace(/\s+/g, ' ')) || 'Numéro de mobile français attendu (06 ou 07).'; },
    cp: function (v) { return /^\d{5}$/.test(v) || 'Code postal à 5 chiffres.'; },
    siret: function (v) { return /^\d{14}$/.test(v.replace(/\s/g, '')) || 'Le SIRET compte 14 chiffres.'; }
  };
  function erreur(el, msg) {
    var lab = el.closest('.fld,.check') || el.parentElement;
    lab.classList.toggle('invalid', !!msg);
    var e = $('.err', lab);
    if (msg) { if (!e) { e = d.createElement('small'); e.className = 'err'; lab.appendChild(e); } e.textContent = msg; }
    else if (e) e.remove();
  }
  function verifierChamp(el) {
    if (el.closest('[hidden]')) { erreur(el, ''); return true; }
    var v = el.type === 'checkbox' ? el.checked : (el.value || '').trim();
    var requis = el.required || (el.hasAttribute('data-req-societe') && val('type') === 'societe') || (el.hasAttribute('data-req-liv') && !val('meme_adresse'));
    var msg = '';
    if (requis && !v) msg = el.type === 'checkbox' ? 'À cocher pour continuer.' : 'Champ à remplir.';
    else if (v && el.getAttribute('data-check')) { var r = REGLES[el.getAttribute('data-check')](v); if (r !== true) msg = r; }
    else if (el.name === 'date_1ere' && v && new Date(v) > new Date()) msg = 'La date ne peut pas être dans le futur.';
    erreur(el, msg);
    var lab = el.closest('.fld');
    if (lab) lab.classList.toggle('ok', !msg && !!v && el.tagName !== 'SELECT');
    return !msg;
  }
  function verifierEtape(n) {
    var sec = $('[data-step="' + n + '"]'), ok = true, premier = null;
    $$('input:not([type=file]):not([data-later]),select', sec).forEach(function (el) { if (!verifierChamp(el)) { ok = false; premier = premier || el; } });
    var msg = '';
    if (n === P_PIECES) {
      var manque = pieces().filter(function (p) { return p.req && !pret(p) && !(p.later && plusTard[p.id]); });
      if (manque.length) { ok = false; msg = 'Il manque : ' + manque.map(function (p) { return p.t.charAt(0).toLowerCase() + p.t.slice(1); }).join(', ') + '.'; premier = $('[data-doc="' + manque[0].id + '"]'); manque.forEach(function (p) { var el = $('[data-doc="' + p.id + '"]'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }); }
      var douteux = Object.keys(fichiers).some(function (k) { return fichiers[k].some(function (o) { return !o.err && o.q && o.q.etat === 'warn'; }); });
      if (ok && douteux) { ok = false; msg = 'Certaines photos semblent difficiles à lire. Reprenez-les, ou choisissez « Garder quand même » : un conseiller vérifiera.'; premier = $('.files li.warn'); }
      var enCours = Object.keys(fichiers).some(function (k) { return fichiers[k].some(function (o) { return !o.err && (o.p < 1 || (o.q && o.q.etat === 'encours')); }); });
      if (ok && enCours) { ok = false; msg = 'Patientez, un envoi est en cours.'; }
    }
    if (n === P_MANDAT && !signe) { ok = false; msg = msg || 'Signez le mandat dans le cadre prévu.'; $('.sign').classList.add('invalid'); premier = premier || $('[data-sign]'); }
    var box = $('.f-err');
    if (!ok) { box.textContent = msg || 'Vérifiez les champs signalés en rouge.'; box.hidden = false; if (premier) { premier.scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'center' }); if (premier.focus) premier.focus({ preventScroll: true }); } }
    else box.hidden = true;
    return ok;
  }
  form.addEventListener('focusout', function (e) { if (e.target.matches('input,select') && e.target.type !== 'file' && (e.target.value || e.target.closest('.invalid'))) verifierChamp(e.target); });
  form.addEventListener('input', function (e) {
    if (e.target.name === 'vin') { var p = e.target.selectionStart; e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); e.target.setSelectionRange(p, p); }
    if (e.target.closest('.invalid')) verifierChamp(e.target);
    majResume(); sauverTard();
  });
  form.addEventListener('change', function (e) {
    majResume();
    if (e.target.name === 'pays' || e.target.name === 'formule' || e.target.name === 'type' || e.target.name === 'date_1ere') rendrePieces();
    sauverTard();
  });
  var tSave; function sauverTard() { clearTimeout(tSave); tSave = setTimeout(sauver, 500); }

  /* ---------- navigation ---------- */
  function aller(n, sansDefil) {
    var avant = etape; etape = n;
    $$('.f-step').forEach(function (s) {
      var on = +s.getAttribute('data-step') === n;
      s.hidden = !on;
      if (on && !calme) { s.classList.remove('enter', 'back'); void s.offsetWidth; s.classList.add(n >= avant ? 'enter' : 'back'); }
    });
    $$('.stepper li').forEach(function (li) { var s = +li.getAttribute('data-s'); li.classList.toggle('done', s < n); li.classList.toggle('on', s === n); if (s === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
    $('[data-prev]').hidden = n === 1 || n === P_PIECES;
    $('[data-next]').hidden = n === P_PAIEMENT;
    $('[data-next-label]').textContent = n === P_PIECES ? 'Envoyer mon dossier' : 'Continuer';
    $('[data-paye-ok]').hidden = !(n === P_PIECES && paye);
    $('.f-err').hidden = true;
    if (n === P_PIECES) rendrePieces();
    if (n === P_MANDAT) { majMandat(); setTimeout(tailleCanvas, 30); }
    if (n === P_PAIEMENT) majRecap();
    if (!sansDefil) $('.stepper').scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'start' });
    sauver();
  }
  $('[data-next]').addEventListener('click', function () {
    if (!verifierEtape(etape)) return;
    if (etape === P_PIECES) finaliser(); else aller(etape + 1);
  });
  $('[data-prev]').addEventListener('click', function () { aller(etape - 1); });
  $$('.stepper li').forEach(function (li) {
    li.addEventListener('click', function () { var s = +li.getAttribute('data-s'); if (s < etape && !paye) aller(s); });
  });

  /* ---------- mandat et signature ---------- */
  function majMandat() {
    $('[data-m-nom]').textContent = (val('prenom') + ' ' + val('nom')).trim() + (val('type') === 'societe' && val('raison') ? ', pour ' + val('raison') : '');
    $('[data-m-veh]').textContent = (val('marque') + ' ' + val('modele')).trim() + ' (' + val('immat_etr') + ')';
    $('[data-m-vin]').textContent = val('vin');
    $('[data-m-import]').hidden = val('formule') !== 'import';
  }
  var cv = $('[data-sign]'), cx = cv.getContext('2d'), trace = false, last = null;
  function tailleCanvas() {
    var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (!r.width) return;
    var img = signe ? cv.toDataURL() : null;
    cv.width = r.width * dpr; cv.height = r.height * dpr; cx.scale(dpr, dpr);
    cx.lineWidth = 2.4; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = '#14171F';
    if (img) { var i = new Image(); i.onload = function () { cx.drawImage(i, 0, 0, r.width, r.height); }; i.src = img; }
  }
  window.addEventListener('resize', function () { if (etape === P_MANDAT) tailleCanvas(); });
  function pt(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  cv.addEventListener('pointerdown', function (e) { trace = true; last = pt(e); cv.setPointerCapture(e.pointerId); e.preventDefault(); });
  cv.addEventListener('pointermove', function (e) {
    if (!trace) return; var p = pt(e);
    cx.beginPath(); cx.moveTo(last.x, last.y); cx.quadraticCurveTo(last.x, last.y, (last.x + p.x) / 2, (last.y + p.y) / 2); cx.lineTo(p.x, p.y); cx.stroke();
    last = p;
    if (!signe) { signe = true; $('.sign').classList.add('signed'); $('.sign').classList.remove('invalid'); }
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function () { trace = false; }); });
  $('[data-sign-clear]').addEventListener('click', function () { cx.clearRect(0, 0, cv.width, cv.height); signe = false; $('.sign').classList.remove('signed'); });

  /* ---------- réduction de la pop-up (code enregistré par main.js) ---------- */
  function remise() {
    var PROMO = window.WWF_PROMO;
    try { return PROMO && PROMO.actif && localStorage.getItem('wwf-promo') === PROMO.code ? PROMO.montant : 0; } catch (e) { return 0; }
  }

  /* ---------- récapitulatif et paiement ---------- */
  function numero() {
    var n = sessionStorage.getItem('wwf-num');
    if (!n) { var t = new Date(); n = 'WWF-' + String(t.getFullYear()).slice(2) + String(t.getMonth() + 1).padStart(2, '0') + '-' + Math.random().toString(36).slice(2, 7).toUpperCase(); try { sessionStorage.setItem('wwf-num', n); } catch (e) {} }
    return n;
  }
  function majRecap() {
    var tot = majResume(), f = val('formule');
    var bloc = function (t, n, lignes) { return '<div class="rc"><div class="rc-h"><b>' + t + '</b><button type="button" class="link" data-goto="' + n + '">Modifier</button></div><dl>' + lignes.map(function (l) { return '<dt>' + l[0] + '</dt><dd>' + esc(l[1] || '-') + '</dd>'; }).join('') + '</dl></div>'; };
    $('[data-recap]').innerHTML =
      bloc('Véhicule', 1, [['Formule', NOMS[f]], ['Véhicule', val('marque') + ' ' + val('modele')], ['Pays d\'achat', val('pays')], ['VIN', val('vin')], ['Immatriculation actuelle', val('immat_etr')]]) +
      bloc('Titulaire', 2, [['Nom', (val('civilite') + ' ' + val('prenom') + ' ' + val('nom')).trim()], val('type') === 'societe' ? ['Société', val('raison') + ' (' + val('siret') + ')'] : ['Statut', 'Particulier'], ['E-mail', val('email')], ['Téléphone', val('tel')], ['Adresse', val('adresse') + ', ' + val('cp') + ' ' + val('ville')]].concat(f !== 'ww' ? [['Livraison des plaques', val('meme_adresse') ? 'À l\'adresse du titulaire' : val('liv_adresse') + ', ' + val('liv_cp') + ' ' + val('liv_ville')]] : [])) ;
    $$('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { aller(+b.getAttribute('data-goto')); }); });
    $('[data-pay-total]').textContent = eur(tot);
    $('[data-pay-label]').textContent = 'Payer ' + eur(tot) + ' par carte';
    var pr = $('[data-pay-promo]'); if (pr) { pr.hidden = !remise(); if (remise()) pr.textContent = 'Code ' + window.WWF_PROMO.code + ' : ' + window.WWF_PROMO.montant + ' € de réduction, déjà saisi sur la page de paiement.'; }
  }
  $('[data-pay]').addEventListener('click', function () {
    var b = this; b.disabled = true; b.classList.add('loading');
    var tot = FRAIS[val('formule')] + TAXES - remise(), num = numero();
    function echec(m) { b.disabled = false; b.classList.remove('loading'); var e = $('.f-err'); e.textContent = m; e.hidden = false; }
    function partir() {
      if (DEMO) return false;
      var u = CFG.paiement_url[val('formule')] || CFG.paiement_url;
      if (typeof u === 'string') { sauver(); location.href = u + (u.indexOf('?') < 0 ? '?' : '&') + 'client_reference_id=' + encodeURIComponent(num) + '&prefilled_email=' + encodeURIComponent(val('email')) + (remise() ? '&prefilled_promo_code=' + encodeURIComponent(window.WWF_PROMO.code) : ''); return true; }
    }
    if (CFG.depot_url) {
      var donnees = {};
      $$('input,select', form).forEach(function (el) {
        if (!el.name || el.type === 'file') return;
        if (el.type === 'radio') { if (el.checked) donnees[el.name] = el.value; }
        else if (el.type === 'checkbox') donnees[el.name] = el.checked;
        else donnees[el.name] = el.value;
      });
      donnees.total = tot;
      appel({ action: 'dossier', dossier: num, donnees: donnees, signature: signe ? cv.toDataURL('image/png') : '' })
        .then(function () { if (DEMO || !partir()) setTimeout(function () { b.disabled = false; b.classList.remove('loading'); paye = true; aller(P_PIECES); }, 300); })
        .catch(function () { echec('Votre dossier n\'a pas pu être enregistré. Vérifiez votre connexion et réessayez, ou écrivez-nous sur WhatsApp.'); });
      return;
    }
    if (!DEMO && partir()) return;
    setTimeout(function () { b.disabled = false; b.classList.remove('loading'); paye = true; aller(P_PIECES); }, calme ? 0 : 1100);
  });
  function finaliser() {
    var b = $('[data-next]'), num = numero();
    var plus = pieces().filter(function (p) { return !pret(p) && plusTard[p.id]; }).map(function (p) { return p.t; });
    if (!CFG.depot_url) { termine(num); return; }
    b.disabled = true; b.classList.add('loading');
    appel({ action: 'pieces', dossier: num, plus_tard: plus })
      .then(function () { b.disabled = false; b.classList.remove('loading'); termine(num); })
      .catch(function () { b.disabled = false; b.classList.remove('loading'); var e = $('.f-err'); e.textContent = 'L\'envoi n\'a pas abouti. Vos fichiers sont bien déposés : réessayez, ou écrivez-nous sur WhatsApp.'; e.hidden = false; });
  }
  function termine(num) {
    $('[data-done-num]').textContent = num;
    $('[data-done-email]').textContent = val('email');
    $('[data-done-prenom]').textContent = val('prenom');
    $('[data-done-plaques]').hidden = val('formule') === 'ww';
    $('.f-grid').hidden = true; $('.stepper').hidden = true; $('.f-head').hidden = true;
    var done = $('.f-done'); done.hidden = false;
    done.scrollIntoView({ behavior: calme ? 'auto' : 'smooth', block: 'start' });
    try { localStorage.removeItem(KEY); sessionStorage.removeItem('wwf-num'); } catch (e) {}
  }

  /* ---------- démarrage ---------- */
  var depart = charger();
  majResume();
  /* retour de la page de paiement Stripe : ?paye=<identifiant de session> */
  var retour = new URLSearchParams(location.search).get('paye');
  if (retour && val('email')) {
    if (CFG.depot_url) appel({ action: 'paye', dossier: numero(), session: retour }).catch(function () {});
    paye = true;
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    aller(P_PIECES, true);
  }
  else aller(depart, true);
})();
