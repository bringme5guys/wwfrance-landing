/* WWFRANCE : simulateur du prix de la carte grise d'un véhicule d'occasion importé (barèmes officiels, voir content/data/simulateur.json). */
(function () {
  var f = document.getElementById('simu'); if (!f) return;
  var D = JSON.parse(document.getElementById('simu-data').textContent);
  var out = document.querySelector('[data-simu-out]');
  var eur = function (v) { return (Math.round(v * 100) / 100).toLocaleString('fr-FR', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €'; };
  var v = function (n) { return f.elements[n].value; };

  function moisDepuis(an, mois) {
    var t = new Date();
    return Math.max(1, (t.getFullYear() - an) * 12 + (t.getMonth() + 1 - mois) + 1); /* mois entamé compté */
  }
  function decote(m) {
    for (var i = 0; i < D.decote.length; i++) if (m <= D.decote[i][0]) return D.decote[i][1];
    return 100;
  }
  function cleCo2(an, mois) {
    if (an >= 2026) return '2026';
    if (an === 2025) return mois >= 3 ? '2025b' : '2024';
    if (an >= 2021) return String(an);
    return null;
  }
  function malusCo2(g, b) {
    if (g < b.seuil) return 0;
    var i = g - b.seuil;
    return i < b.grille.length ? b.grille[i] : b.plafond;
  }
  function malusMasse(kg, b) {
    return b.tranches.reduce(function (s, t) { var fin = t[1] === null ? Infinity : t[1]; return s + Math.max(0, Math.min(kg, fin) - t[0] + 1) * t[2]; }, 0);
  }

  function calcul() {
    var reg = D.regions[+v('region')], cv = Math.max(0, parseInt(v('cv'), 10) || 0);
    var dt = v('date'), an = dt ? +dt.slice(0, 4) : null, mo = dt ? +dt.slice(5, 7) : null;
    var energie = v('energie'), g = parseInt(v('co2'), 10), kg = parseInt(v('masse'), 10), sansCoc = f.elements.sans_coc.checked;
    var L = [], notes = [], aCalculer = false;
    var age = an ? moisDepuis(an, mo) : 0;

    var tr = cv * reg[1], demi = age > 120;
    if (demi) tr = tr / 2;
    L.push(['Taxe régionale', cv + ' CV x ' + eur(reg[1]) + (demi ? ', réduite de moitié (plus de 10 ans)' : ''), tr]);
    L.push(['Taxe fixe', '', D.taxe_fixe]);
    L.push(["Redevance d'acheminement", '', D.acheminement]);
    if (energie === 'electrique') notes.push('Certaines régions exonèrent tout ou partie de la taxe régionale pour les véhicules électriques : non pris en compte ici.');

    var co2 = 0, masse = 0, pct = an ? decote(age) : 0;
    if (energie === 'electrique') {
      L.push(['Malus CO2 et malus au poids', 'exonérés (électrique ou hydrogène)', 0]);
    } else if (!an) {
      aCalculer = true;
    } else if (an < 2015) {
      L.push(['Malus CO2 et malus au poids', '1re immatriculation avant 2015 : aucun malus', 0]);
    } else if (sansCoc) {
      aCalculer = true; notes.push('Sans réception européenne, le malus se calcule sur la puissance administrative avec le barème de l\'année de 1re immatriculation : un conseiller le calcule avec vous.');
    } else {
      var k = cleCo2(an, mo);
      if (!k) { aCalculer = true; notes.push('1re immatriculation entre 2015 et 2020 : le barème de cette année-là n\'est pas intégré au simulateur. Un conseiller le calcule avec vous.'); }
      else if (isNaN(g)) { aCalculer = true; notes.push('Indiquez les émissions de CO2 (case V.7 du certificat) pour calculer le malus.'); }
      else {
        var b = D.co2[k], kb = String(Math.min(an, 2026)), bm = D.masse[kb];
        co2 = malusCo2(g, b);
        if (bm && !isNaN(kg)) {
          var kgEff = kg;
          if (kb === '2026' && bm.abattements && bm.abattements[energie]) kgEff = energie === 'hybride_rechargeable' ? Math.max(kg - 200, kg * 0.85) : kg - bm.abattements[energie];
          masse = co2 >= b.plafond ? 0 : malusMasse(kgEff, bm);
        } else if (!bm) notes.push('Malus au poids : pas de barème publié pour une 1re immatriculation avant 2022.');
        else notes.push('Indiquez la masse (case G) pour calculer le malus au poids.');
        var plaf = Math.min(co2 + masse, b.plafond);
        if (co2 + masse > b.plafond) masse = plaf - co2;
        var k2 = (100 - pct) / 100;
        L.push(['Malus CO2', g + ' g/km, barème ' + (k === '2025b' ? 'mars à déc. 2025' : k === '2024' && an === 2025 ? 'janv.-févr. 2025' : k) + ', ' + eur(co2) + ' avant décote de ' + pct + ' %', co2 * k2]);
        if (bm) L.push(['Malus au poids', isNaN(kg) ? 'masse non renseignée' : kg + ' kg, ' + eur(masse) + ' avant décote de ' + pct + ' %', masse * k2]);
      }
    }
    var tot = L.reduce(function (s, l) { return s + l[2]; }, 0);
    out.innerHTML = '<ul class="simu-lines">' + L.map(function (l) { return '<li><span>' + l[0] + (l[1] ? '<small>' + l[1] + '</small>' : '') + '</span><b>' + eur(l[2]) + '</b></li>'; }).join('') + '</ul>' +
      '<div class="simu-tot"><span>' + (aCalculer ? 'Total hors malus' : 'Total estimé de la carte grise') + '</span><b>' + eur(tot) + '</b></div>' +
      (aCalculer ? '<p class="simu-warn">Malus à calculer : complétez les champs ou demandez à un conseiller.</p>' : '') +
      (notes.length ? '<ul class="simu-notes">' + notes.map(function (n) { return '<li>' + n + '</li>'; }).join('') + '</ul>' : '') +
      '<p class="simu-src">Estimation indicative fondée sur les barèmes publiés sur service-public.fr (mise à jour : ' + D.maj + '). Le montant exact est celui calculé lors de la demande de carte grise.</p>';
  }
  f.addEventListener('input', calcul); f.addEventListener('change', calcul);
  calcul();
})();
