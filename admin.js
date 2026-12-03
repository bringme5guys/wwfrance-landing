(function () {
  'use strict';
  var d = document, URL_API = window.WWF_ADMIN, mdp = '';
  var $ = function (s, r) { return (r || d).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || d).querySelectorAll(s)); };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var STATUTS = { brouillon: 'Brouillon', a_payer: 'Non payé', paye: 'Payé, à traiter', en_cours: 'En cours', pieces_manquantes: 'Pièces manquantes', termine: 'Terminé', annule: 'Annulé' };
  var FORMULES = { ww: 'Certificat WW seul', plaques: 'WW + plaques roses', import: 'Import complet' };
  var PIECES = { cert_etr: 'Certificat d\'immatriculation étranger', propriete: 'Facture ou certificat de cession', identite: 'Pièce d\'identité', domicile: 'Justificatif de domicile', permis: 'Permis de conduire', fiscal: 'Quitus fiscal', coc: 'Certificat de conformité', ct: 'Contrôle technique', kbis: 'Kbis' };
  var CHAMPS = [['civilite', 'Civilité'], ['prenom', 'Prénom'], ['nom', 'Nom'], ['type', 'Statut'], ['raison', 'Raison sociale'], ['siret', 'SIRET'], ['naissance', 'Date de naissance'], ['lieu_naissance', 'Lieu de naissance'], ['email', 'E-mail'], ['tel', 'Téléphone'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville'], ['pays', 'Pays d\'achat'], ['marque', 'Marque'], ['modele', 'Modèle'], ['vin', 'VIN'], ['immat_etr', 'Immatriculation étrangère'], ['date_1ere', '1re immatriculation'], ['meme_adresse', 'Livraison à l\'adresse du titulaire'], ['liv_adresse', 'Adresse de livraison'], ['liv_cp', 'CP livraison'], ['liv_ville', 'Ville livraison'], ['total', 'Total TTC']];
  var tous = [], filtre = '', courant = null;
  var date = function (s) { return s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-'; };

  function api(corps) {
    return fetch(URL_API, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin': mdp }, body: JSON.stringify(corps) })
      .then(function (r) { return r.json().then(function (j) { if (r.status === 401) throw new Error('auth'); if (!r.ok) throw new Error(j.erreur || 'serveur'); return j; }); });
  }

  /* ---------- connexion ---------- */
  function entrer(m, silencieux) {
    mdp = m;
    return api({ action: 'liste' }).then(function (j) {
      try { sessionStorage.setItem('wwf-adm', m); } catch (e) {}
      $('[data-login]').hidden = true; $('[data-app]').hidden = false; $('[data-sortir]').hidden = false;
      tous = j.dossiers || []; liste();
    }).catch(function (e) {
      mdp = '';
      if (!silencieux) { var p = $('[data-login-err]'); p.textContent = e.message === 'auth' ? 'Mot de passe incorrect.' : 'Serveur injoignable.'; p.hidden = false; }
    });
  }
  $('[data-login]').addEventListener('submit', function (e) { e.preventDefault(); entrer(this.mdp.value); });
  $('[data-sortir]').addEventListener('click', function () { try { sessionStorage.removeItem('wwf-adm'); } catch (e) {} location.reload(); });
  try { var m = sessionStorage.getItem('wwf-adm'); if (m) entrer(m, true); } catch (e) {}

  /* ---------- liste ---------- */
  function nbPieces(x) { return x.pieces && x.pieces[0] ? x.pieces[0].count : 0; }
  function liste() {
    var q = ($('[data-q]').value || '').toLowerCase();
    var l = tous.filter(function (x) {
      if (filtre === 'a_traiter' && !(x.paye && ['paye', 'en_cours', 'pieces_manquantes'].indexOf(x.statut) >= 0)) return false;
      if (filtre && filtre !== 'a_traiter' && x.statut !== filtre) return false;
      return !q || [x.id, x.nom, x.email].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    $('[data-liste]').innerHTML = l.length ? l.map(function (x) {
      var aVerif = !x.paye && x.paiement && x.paiement.session;
      return '<button type="button" class="adm-ligne' + (courant === x.id ? ' on' : '') + '" data-id="' + esc(x.id) + '">' +
        '<span class="adm-l1"><b>' + esc(x.nom || 'Sans nom') + '</b><span class="st st-' + esc(x.statut) + '">' + esc(STATUTS[x.statut] || x.statut) + '</span></span>' +
        '<span class="adm-l2"><code>' + esc(x.id) + '</code> · ' + esc(FORMULES[x.formule] || '-') + ' · ' + nbPieces(x) + ' pièce(s)' + (aVerif ? ' · <em>paiement à vérifier</em>' : '') + '</span>' +
        '<span class="adm-l2">' + esc(x.email || '') + ' · ' + date(x.cree_le) + '</span></button>';
    }).join('') : '<p class="muted">Aucun dossier.</p>';
    $$('[data-id]').forEach(function (b) { b.addEventListener('click', function () { detail(b.getAttribute('data-id')); }); });
  }
  $$('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () { $$('[data-f]').forEach(function (x) { x.classList.remove('on'); }); b.classList.add('on'); filtre = b.getAttribute('data-f'); liste(); });
  });
  $('[data-q]').addEventListener('input', liste);
  $('[data-rafraichir]').addEventListener('click', function () { api({ action: 'liste' }).then(function (j) { tous = j.dossiers || []; liste(); if (courant) detail(courant); }); });

  /* ---------- détail ---------- */
  function detail(id) {
    courant = id; liste();
    var zone = $('[data-detail]'); zone.innerHTML = '<p class="muted">Chargement…</p>';
    api({ action: 'detail', id: id }).then(function (j) {
      var x = j.dossier, dn = x.donnees || {}, pc = j.pieces.filter(function (p) { return !p.retiree; }), ret = j.pieces.length - pc.length;
      var pay = x.paiement || {};
      var groupes = {}; pc.forEach(function (p) { (groupes[p.piece] = groupes[p.piece] || []).push(p); });
      zone.innerHTML =
        '<div class="adm-dh"><div><h2>' + esc(x.nom || 'Sans nom') + '</h2><code>' + esc(x.id) + '</code> · créé le ' + date(x.cree_le) + '</div>' +
        '<span class="st st-' + esc(x.statut) + '">' + esc(STATUTS[x.statut] || x.statut) + '</span></div>' +
        '<div class="adm-box"><h3>Suivi</h3><div class="adm-row">' +
        '<label class="fld">Statut<select data-statut>' + Object.keys(STATUTS).map(function (k) { return '<option value="' + k + '"' + (k === x.statut ? ' selected' : '') + '>' + STATUTS[k] + '</option>'; }).join('') + '</select></label>' +
        '<label class="check"><input type="checkbox" data-paye' + (x.paye ? ' checked' : '') + '><span>Paiement reçu</span></label></div>' +
        '<p class="adm-pay">' + (x.paye ? 'Payé' + (pay.montant ? ' : ' + (pay.montant / 100).toFixed(2).replace('.', ',') + ' €' : '') + (pay.verifie ? ', vérifié auprès de Stripe' : ', confirmé à la main') :
          pay.session ? 'Retour de paiement reçu mais non vérifié automatiquement : contrôlez dans Stripe (référence client ' + esc(x.id) + ').' : 'Aucun paiement.') + '</p>' +
        '<label class="fld">Note interne<textarea data-note rows="3">' + esc(x.note || '') + '</textarea></label>' +
        '<button type="button" class="btn dark" data-save>Enregistrer</button> <span class="muted" data-saved hidden>Enregistré</span></div>' +
        '<div class="adm-box"><h3>Pièces (' + pc.length + ')' + (ret ? ' <small class="muted">' + ret + ' retirée(s) par le client</small>' : '') + '</h3>' +
        (pc.length ? Object.keys(groupes).map(function (k) {
          return '<div class="adm-pg"><b>' + esc(PIECES[k] || k) + '</b><div class="adm-files">' + groupes[k].map(function (p) {
            var u = j.liens[p.chemin] || '#', img = /^image\/(jpeg|png|webp)$/.test(p.type), q = p.qualite || {};
            return '<a class="adm-file" href="' + esc(u) + '" target="_blank" rel="noopener">' + (img ? '<img src="' + esc(u) + '" alt="">' : '<span class="pdf">PDF</span>') +
              '<span>' + esc(p.nom) + '<small>' + Math.max(1, Math.round(p.taille / 1024)) + ' Ko' + (q.etat === 'warn' || q.etat === 'garde' ? ' · <em>qualité douteuse</em>' : q.etat === 'ok' ? ' · nette' : '') + '</small></span></a>';
          }).join('') + '</div></div>';
        }).join('') : '<p class="muted">Aucune pièce reçue.</p>') +
        (dn.a_envoyer_plus_tard && dn.a_envoyer_plus_tard.length ? '<p class="adm-pay">À envoyer plus tard : ' + esc(dn.a_envoyer_plus_tard.join(', ')) + '</p>' : '') + '</div>' +
        '<div class="adm-box"><h3>Demande</h3><p><b>' + esc(FORMULES[x.formule] || '-') + '</b></p><dl class="adm-dl">' +
        CHAMPS.filter(function (c) { return dn[c[0]] !== undefined && dn[c[0]] !== ''; }).map(function (c) {
          var v = dn[c[0]]; if (v === true) v = 'Oui'; if (v === false) v = 'Non';
          return '<dt>' + c[1] + '</dt><dd>' + esc(v) + '</dd>';
        }).join('') + '</dl></div>' +
        '<div class="adm-box"><h3>Mandat signé</h3>' + (x.signature_chemin && j.liens[x.signature_chemin] ? '<img class="adm-sig" src="' + esc(j.liens[x.signature_chemin]) + '" alt="Signature du client">' : '<p class="muted">Pas encore de signature.</p>') +
        '<p class="muted">Liens des fichiers valables 10 minutes : actualisez si besoin.</p></div>';
      $('[data-save]', zone).addEventListener('click', function () {
        api({ action: 'maj', id: x.id, statut: $('[data-statut]', zone).value, paye: $('[data-paye]', zone).checked, note: $('[data-note]', zone).value })
          .then(function () { $('[data-saved]', zone).hidden = false; return api({ action: 'liste' }); })
          .then(function (j2) { tous = j2.dossiers || []; liste(); });
      });
    }).catch(function () { zone.innerHTML = '<p class="adm-err">Impossible de charger ce dossier.</p>'; });
  }
})();
