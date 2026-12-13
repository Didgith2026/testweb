/* TESTWEB — tests théoriques de certification (version web de Testwin03).
   Mêmes règles que le logiciel WinDev : identification, choix du test, UNE réponse par question (définitive, sans
   correction affichée), bouton « + » pour passer à la suivante, note sur 20 = bonnes réponses / questions x 20. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const IMG = (n) => "img/" + n;
  const CLE_ELEVES = "testweb.eleves";     // tous les élèves connus sur cet appareil et leurs résultats
  const CLE_COURANT = "testweb.eleve";     // élève actuellement identifié
  // Code de l'espace formateur : seule son empreinte SHA-256 est écrite ici, le code lui-même n'apparaît nulle part.
  // Ici : la même empreinte que R408WEB, donc le même code formateur. Pour en choisir un autre : voir README.md.
  const EMPREINTE_CODE = "3ec248805ec715467f8370d10d0d7022db764f2862ee8e01c92dcf83e60d6901";
  // Seuils de couleur des notes /20 dans le récapitulatif (à ajuster si besoin ; le logiciel d'origine n'affiche que la note)
  const SEUIL_BON = 14, SEUIL_MOYEN = 10;

  // SHA-256 en JavaScript pur (fonctionne aussi en ouvrant index.html depuis une clé USB)
  function sha256(texte) {
    const K = [], H = [];
    const premier = (n) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
    for (let n = 2, i = 0; i < 64; n++) if (premier(n)) {
      if (i < 8) H[i] = (Math.pow(n, 1 / 2) * 2 ** 32) | 0;
      K[i++] = (Math.pow(n, 1 / 3) * 2 ** 32) | 0;
    }
    const o = Array.from(new TextEncoder().encode(texte));
    const l = o.length * 8;
    o.push(0x80);
    while (o.length % 64 !== 56) o.push(0);
    for (let s = 56; s >= 0; s -= 8) o.push(s >= 32 ? 0 : (l >>> s) & 255);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < o.length; i += 64) {
      const w = [];
      for (let t = 0; t < 64; t++) {
        if (t < 16) w[t] = (o[i + 4 * t] << 24) | (o[i + 4 * t + 1] << 16) | (o[i + 4 * t + 2] << 8) | o[i + 4 * t + 3];
        else {
          const s0 = r(w[t - 15], 7) ^ r(w[t - 15], 18) ^ (w[t - 15] >>> 3);
          const s1 = r(w[t - 2], 17) ^ r(w[t - 2], 19) ^ (w[t - 2] >>> 10);
          w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
        }
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        [h, g, f, e, d, c, b, a] = [g, f, e, (d + t1) | 0, c, b, a, (t1 + t2) | 0];
      }
      [a, b, c, d, e, f, g, h].forEach((v, k) => { H[k] = (H[k] + v) | 0; });
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }
  const codeFormateurOk = (saisie) => sha256(saisie.trim().toUpperCase()) === EMPREINTE_CODE;

  // ---------- Mise à l'échelle de la scène 1280 x 800 ----------
  const scene = $("#scene");
  function ajuste() {
    const k = Math.min(innerWidth / 1280, innerHeight / 800);
    scene.style.transform = `scale(${k})`;
  }
  addEventListener("resize", ajuste);
  ajuste();

  // ---------- Navigation entre écrans ----------
  let ecranCourant = null;
  function montre(nom) {
    document.querySelectorAll(".ecran").forEach((e) => e.classList.toggle("actif", e.id === "ecran-" + nom));
    ecranCourant = nom;
  }

  // ---------- Élèves et résultats, enregistrés dans le navigateur (localStorage) ----------
  // { "dupont|lea|2bp": { nom, prenom, classe, etab, tests: ["AM",…], resultats: { AM: { vert, jaune, note, meilleur, essais, date } } } }
  const lit = (cle, defaut) => { try { return JSON.parse(localStorage.getItem(cle)) ?? defaut; } catch { return defaut; } };
  const ecrit = (cle, v) => { try { localStorage.setItem(cle, JSON.stringify(v)); } catch { /* navigation privée */ } };
  const eleves = () => lit(CLE_ELEVES, {});
  const sansAccent = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim().replace(/\s+/g, " ");
  const idEleve = (nom, prenom, classe) => [nom, prenom, classe].map(sansAccent).join("|");
  const majuscule = (s) => s.trim().toLowerCase().replace(/(^|[\s-])\S/g, (c) => c.toUpperCase());
  const echappe = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let courant = lit(CLE_COURANT, null);
  const eleveCourant = () => (courant && eleves()[courant]) || null;
  const nomComplet = (e) => `${e.prenom} ${e.nom}${e.classe ? " (" + e.classe + ")" : ""}`;
  const maintenant = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const dateFr = (d) => (d ? d.replace(/^(\d{4})-(\d\d)-(\d\d)/, "$3/$2/$1") : "");
  const nomTest = (t) => `${t.titre} · ${t.sous}`;
  const fmtNote = (n) => String(n).replace(".", ",");
  // note sur 20 = bonnes réponses / (bonnes réponses + erreurs) x 20, comme l'écran de fin du logiciel
  const calculeNote = (vert, jaune) => (vert + jaune ? Math.round((vert / (vert + jaune)) * 200) / 10 : 0);
  const classeNote = (n) => (n >= SEUIL_BON ? "c0" : n >= SEUIL_MOYEN ? "c1" : "c3");
  const testsDe = (e) => TESTS.filter((t) => !e.tests || e.tests.includes(t.code));

  function enregistre(code, vert, jaune) {
    const tous = eleves();
    const e = tous[courant];
    if (!e) return;
    const note = calculeNote(vert, jaune);
    const r = e.resultats[code] || { essais: 0, meilleur: note };
    r.essais++;
    r.vert = vert;
    r.jaune = jaune;
    r.note = note;
    r.meilleur = Math.max(r.meilleur ?? note, note);
    r.date = maintenant();
    e.resultats[code] = r;
    ecrit(CLE_ELEVES, tous);
  }

  // ---------- Code d'accès aux tests (créé et donné par le formateur) ----------
  // js/acces.js liste les codes valables sous forme d'empreintes SHA-256 : { h, groupe, fin }.
  // Liste vide = accès libre. Le formateur gère la liste dans « Espace formateur > Codes d'accès ».
  const CLE_ACCES = "testweb.acces";       // code validé sur cet appareil (son empreinte)
  const CLE_CODES = "testweb.codes";       // brouillon du formateur : codes à publier / à retirer, codes en clair
  const ACCES = window.ACCES || null;
  const codesPublies = () => (ACCES && Array.isArray(ACCES.codes) ? ACCES.codes : []);
  const normCode = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const empreinteCode = (s) => sha256("TESTWIN-ACCES|" + normCode(s));
  const aujourdhui = () => maintenant().slice(0, 10);
  const expire = (c) => !!c.fin && c.fin < aujourdhui();       // valable jusqu'à la fin du jour indiqué
  const accesLibre = () => !!ACCES && codesPublies().length === 0;

  const SYNC = window.SYNC || {};               // js/sync.js : adresse du script Google (vide = pas d'envoi des résultats)
  const syncActive = () => !!SYNC.url;
  // Le code retenu sur cet appareil est-il toujours en ligne et valable ? (sinon le formateur l'a retiré ou il a expiré)
  function accesValide() {
    const m = lit(CLE_ACCES, null);
    const c = m && codesPublies().find((x) => x.h === m.h);
    // l'envoi des résultats prouve le code au script Google : un appareil qui n'a gardé que l'empreinte le retape une fois
    if (c && syncActive() && !m.c) return null;
    return c && !expire(c) ? c : null;
  }
  const groupeAcces = () => (accesValide() || {}).groupe || "";

  function acceder() {
    if (accesLibre() || accesValide()) return afficheIdent();
    $("#f-acces").reset();
    $("#acces-erreur").textContent = ACCES ? "" : "Le fichier des codes d'accès est introuvable. Préviens ton formateur.";
    montre("acces");
    setTimeout(() => $("#i-acces").focus(), 50);
  }
  let echecsCode = 0, bloqueJusqua = 0;
  $("#f-acces").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const err = $("#acces-erreur");
    const attente = Math.ceil((bloqueJusqua - Date.now()) / 1000);
    if (attente > 0) { err.textContent = `Trop d'essais. Patiente ${attente} seconde(s).`; return; }
    const saisie = normCode($("#i-acces").value);
    if (!saisie) return;
    const h = empreinteCode(saisie);
    const c = codesPublies().find((x) => x.h === h);
    if (!c) {
      if (++echecsCode % 5 === 0) bloqueJusqua = Date.now() + 15000;
      err.textContent = "Code incorrect. Vérifie auprès de ton formateur.";
      return;
    }
    if (expire(c)) { err.textContent = `Ce code n'est plus valable (jusqu'au ${dateFr(c.fin)}). Demande un nouveau code à ton formateur.`; return; }
    echecsCode = 0;
    ecrit(CLE_ACCES, { h, c: saisie });
    afficheIdent();
  });
  $("#bt-acces-retour").addEventListener("click", () => montre("accueil"));

  // ---------- Envoi des résultats au formateur (Google Sheets) ----------
  // Chaque résultat porte « sync » = la date de son dernier envoi réussi. Ce qui n'a pas été envoyé (pas de réseau,
  // script en panne, code refusé…) est simplement renvoyé plus tard : aucune file d'attente à gérer, rien ne se perd.
  // Le script remplace une ligne déjà reçue (même élève, même test) : renvoyer deux fois ne crée pas de doublon.
  let envoiEnCours = false, erreurEnvoi = "", dernierEnvoi = 0;
  const aEnvoyer = (e) => TESTS.filter((t) => { const r = e.resultats[t.code]; return r && r.sync !== r.date; });
  async function postSync(corps) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 25000);
    try {
      const r = await fetch(SYNC.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(corps), signal: ctl.signal });
      return await r.json();
    } finally { clearTimeout(t); }
  }
  const messageErreur = (err) => {
    const m = (err && err.message) || "";
    if (err && err.name === "AbortError") return "serveur trop lent";
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "pas de connexion";
    return { code: "code d'accès refusé", format: "format refusé", lignes: "format refusé", colonnes: "format refusé", vide: "format refusé" }[m] || m || "échec";
  };
  function majEtatEnvoi() {
    const el = $("#sync-etat");
    if (!el) return;
    if (!syncActive()) { el.style.display = "none"; return; }
    const e = eleveCourant(), n = e ? aEnvoyer(e).length : 0;
    el.style.display = "";
    el.className = "sync-etat " + (erreurEnvoi ? "ko" : envoiEnCours || n ? "cours" : "ok");
    el.textContent = envoiEnCours ? "☁ Envoi de tes résultats au formateur…"
      : erreurEnvoi ? `☁ ${n} résultat(s) pas encore envoyé(s) : ${erreurEnvoi}. Nouvel essai automatique.`
      : n ? `☁ ${n} résultat(s) à envoyer…`
      : dernierEnvoi ? "☁ Tes résultats sont envoyés au formateur ✔" : "☁ Tes résultats seront envoyés au formateur";
  }
  async function envoieResultats() {
    if (!syncActive() || envoiEnCours || !courant) return;
    const id = courant, e = eleves()[id];
    if (!e) return;
    const tests = aEnvoyer(e);
    if (!tests.length) { majEtatEnvoi(); return; }
    const acces = lit(CLE_ACCES, null);
    envoiEnCours = true; majEtatEnvoi();
    try {
      const reduit = { ...e, resultats: Object.fromEntries(tests.map((t) => [t.code, e.resultats[t.code]])) };
      const rep = await postSync({ action: "envoi", code: (acces && acces.c) || "", lignes: lignesEleve(reduit) });
      if (!rep || !rep.ok) throw new Error((rep && rep.erreur) || "réponse inattendue");
      const tous = eleves(), e2 = tous[id];
      if (e2) {
        tests.forEach((t) => { const r = e2.resultats[t.code]; if (r && r.date === e.resultats[t.code].date) r.sync = r.date; });
        ecrit(CLE_ELEVES, tous);
      }
      erreurEnvoi = ""; dernierEnvoi = Date.now();
    } catch (err) { erreurEnvoi = messageErreur(err); }
    envoiEnCours = false; majEtatEnvoi();
  }
  setInterval(envoieResultats, 60000);                    // renvoi automatique de ce qui n'est pas parti
  addEventListener("online", envoieResultats);
  if (syncActive()) { const i = $("#ident-sync-info"); if (i) i.style.display = ""; }

  // ---------- Identification et choix des tests ----------
  let modifTests = false;                       // vrai quand l'élève déjà identifié change seulement ses tests
  function afficheIdent(eleve) {
    modifTests = !!eleve;
    $("#f-ident").reset();
    $("#ident-erreur").textContent = "";
    if (eleve) {
      $("#i-nom").value = eleve.nom; $("#i-prenom").value = eleve.prenom;
      $("#i-classe").value = eleve.classe || ""; $("#i-etab").value = eleve.etab || "";
      document.querySelectorAll("input[name=test]").forEach((c) => { c.checked = testsDe(eleve).some((t) => t.code === c.value); });
    } else {
      $("#i-classe").value = groupeAcces();      // la classe vient du code d'accès (modifiable)
    }
    const tous = eleves();
    const ids = eleve ? [] : Object.keys(tous).sort((a, b) => (tous[b].vu || "").localeCompare(tous[a].vu || "")).slice(0, 12);
    $("#eleves-connus").innerHTML = ids.length
      ? "<p class='aide-txt'>Déjà venu sur cet appareil ? Clique sur ton nom :</p>" +
        ids.map((id) => `<button class="puce" data-id="${echappe(id)}">${echappe(nomComplet(tous[id]))}</button>`).join("")
      : "";
    $("#eleves-connus").querySelectorAll(".puce").forEach((b) => b.addEventListener("click", () => connecte(b.dataset.id)));
    montre("ident");
    setTimeout(() => $("#i-nom").focus(), 50);
  }
  function connecte(id) {
    const tous = eleves();
    tous[id].vu = maintenant();
    ecrit(CLE_ELEVES, tous);
    courant = id;
    ecrit(CLE_COURANT, id);
    afficheMenu();
    envoieResultats();             // renvoie ce qui n'était pas encore parti (résultats faits hors connexion)
  }
  $("#f-ident").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const nom = $("#i-nom").value.trim().toUpperCase(), prenom = majuscule($("#i-prenom").value);
    const classe = $("#i-classe").value.trim().toUpperCase(), etab = $("#i-etab").value.trim();
    if (!nom || !prenom) return;
    const tests = [...document.querySelectorAll("input[name=test]:checked")].map((c) => c.value);
    if (!tests.length) { $("#ident-erreur").textContent = "Sélectionne au moins un test."; return; }
    const id = idEleve(nom, prenom, classe);
    const tous = eleves();
    if (!tous[id]) tous[id] = { nom, prenom, classe, resultats: {} };
    tous[id].etab = etab;
    tous[id].tests = tests;
    ecrit(CLE_ELEVES, tous);
    connecte(id);
  });
  $("#bt-ident-retour").addEventListener("click", () => (modifTests ? afficheMenu() : montre("accueil")));

  // ---------- Choix du test ----------
  function afficheMenu() {
    const e = eleveCourant();
    if (!e) return afficheIdent();
    $("#menu-eleve").textContent = `Élève : ${nomComplet(e)} — choisis ton test`;
    const r = e.resultats;
    const grille = $("#grille");
    grille.innerHTML = "";
    const liste = testsDe(e);
    // comme l'écran d'origine : R408 à gauche (3 annexes), R457 et NT24 à droite
    const colonnes = [[["R408", "Recommandation R408"]], [["R457", "Recommandation R457"], ["NT24", "Notice technique NT24"]]];
    for (const groupes of colonnes) {
      const col = document.createElement("div");
      col.className = "col-menu";
      grille.appendChild(col);
      for (const [g, titre] of groupes) {
      const ts = liste.filter((t) => t.groupe === g);
      if (!ts.length) continue;
      col.insertAdjacentHTML("beforeend", `<h3 class="rubrique-menu">${titre}</h3>`);
      for (const t of ts) {
        const b = document.createElement("button");
        const res = r[t.code];
        b.className = "carte-test" + (res ? " fait" : "");
        b.innerHTML = `<span class="t1">${echappe(t.titre)}</span><span class="t2">${echappe(t.sous)}</span>` +
          `<span class="t3">${t.questions.length} questions</span>` +
          (res
            ? `<span class="res ${classeNote(res.note)}" title="Dernier essai le ${dateFr(res.date)}"><div class="n">${fmtNote(res.note)}<small> / 20</small></div>` +
              `<div class="essais">${res.essais} essai${res.essais > 1 ? "s" : ""} · meilleure note ${fmtNote(res.meilleur)}</div></span>`
            : `<span class="res vide"><div class="n">pas encore fait</div></span>`);
        b.addEventListener("click", () => ouvreTest(t));
        col.appendChild(b);
      }
      }
    }
    if (!liste.length) grille.innerHTML = "<p class='aucun-test'>Aucun test sélectionné : clique sur « Modifier mes tests ».</p>";
    montre("menu");
    majEtatEnvoi();
  }
  // ENTRER mène toujours à l'identification : sur un poste partagé, chaque élève se signale
  $("#bt-entrer").addEventListener("click", acceder);
  $("#bt-menu-retour").addEventListener("click", () => { courant = null; ecrit(CLE_COURANT, null); acceder(); });
  $("#bt-menu-tests").addEventListener("click", () => { const e = eleveCourant(); if (e) afficheIdent(e); });

  // ---------- Export / import CSV (ouvrable dans Excel) ----------
  const COLONNES = ["Nom", "Prénom", "Classe", "Test", "Code", "Questionnaire", "Questions", "Justes", "Erreurs",
    "Note /20", "Meilleure note /20", "Essais", "Date", "Établissement"];
  function lignesEleve(e) {
    return TESTS.filter((t) => e.resultats[t.code]).map((t) => {
      const r = e.resultats[t.code];
      return [e.nom, e.prenom, e.classe, t.groupe, t.code, nomTest(t), t.questions.length, r.vert, r.jaune,
        r.note, r.meilleur, r.essais, r.date, e.etab || ""];
    });
  }
  function telechargeTexte(nomFichier, texte, type) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texte], { type }));
    a.download = nomFichier.replace(/[^\w.-]+/g, "_");
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function telecharge(nomFichier, lignes) {
    // notes décimales avec une virgule : l'Excel français les lit alors comme des nombres (et non comme des dates)
    const cell = (v) => { const s = typeof v === "number" && !Number.isInteger(v) ? String(v).replace(".", ",") : String(v ?? ""); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const texte = "﻿" + [COLONNES, ...lignes].map((l) => l.map(cell).join(";")).join("\r\n");
    telechargeTexte(nomFichier, texte, "text/csv;charset=utf-8");
  }
  function lisCSV(texte) {
    texte = texte.replace(/^﻿/, "");
    const sep = (texte.split(/\r?\n/)[0].match(/;/g) || []).length >= (texte.split(/\r?\n/)[0].match(/,/g) || []).length ? ";" : ",";
    const lignes = [];
    let ligne = [], champ = "", guill = false;
    for (let i = 0; i < texte.length; i++) {
      const c = texte[i];
      if (guill) {
        if (c === '"' && texte[i + 1] === '"') { champ += '"'; i++; } else if (c === '"') guill = false; else champ += c;
      } else if (c === '"') guill = true;
      else if (c === sep) { ligne.push(champ); champ = ""; }
      else if (c === "\n" || c === "\r") {
        if (c === "\r" && texte[i + 1] === "\n") i++;
        ligne.push(champ); lignes.push(ligne); ligne = []; champ = "";
      } else champ += c;
    }
    if (champ || ligne.length) { ligne.push(champ); lignes.push(ligne); }
    return lignes.filter((l) => l.some((c) => c.trim()));
  }
  const nombre = (s) => parseFloat(String(s ?? "").replace(",", "."));
  // Fusionne des lignes de bilan dans les élèves de ce poste (le résultat le plus récent l'emporte)
  function importe(lignes) {
    const tete = lignes.shift().map((h) => sansAccent(h));
    const col = (nom) => tete.indexOf(sansAccent(nom));
    const c = Object.fromEntries(COLONNES.map((n) => [n, col(n)]));
    if (c.Nom < 0 || c.Code < 0 || c.Erreurs < 0 || c["Note /20"] < 0) throw new Error("ce fichier n'est pas un bilan TESTWEB");
    const tous = eleves();
    let n = 0;
    for (const l of lignes) {
      const nom = (l[c.Nom] || "").trim().toUpperCase(), prenom = majuscule(l[c["Prénom"]] || "");
      const classe = (l[c.Classe] || "").trim().toUpperCase(), code = (l[c.Code] || "").trim();
      if (!nom || !TESTS.some((t) => t.code === code)) continue;
      const id = idEleve(nom, prenom, classe);
      const e = tous[id] || (tous[id] = { nom, prenom, classe, resultats: {} });
      if (c["Établissement"] >= 0 && l[c["Établissement"]]) e.etab = l[c["Établissement"]].trim();
      const vert = +l[c.Justes] || 0, jaune = +l[c.Erreurs] || 0;
      const note = Number.isNaN(nombre(l[c["Note /20"]])) ? calculeNote(vert, jaune) : nombre(l[c["Note /20"]]);
      let meilleur = c["Meilleure note /20"] < 0 ? NaN : nombre(l[c["Meilleure note /20"]]);
      if (Number.isNaN(meilleur)) meilleur = note;
      const r = { vert, jaune, note, meilleur, essais: +l[c.Essais] || 1, date: (l[c.Date] || "").trim() };
      const ancien = e.resultats[code];
      if (!ancien || (r.date || "") >= (ancien.date || "")) { e.resultats[code] = r; n++; }
    }
    ecrit(CLE_ELEVES, tous);
    return n;
  }

  // ---------- Bilan de l'élève ----------
  function afficheBilan() {
    const e = eleveCourant();
    if (!e) return afficheIdent();
    $("#bilan-titre").textContent = "Bilan de " + nomComplet(e);
    const faits = TESTS.filter((t) => e.resultats[t.code]);
    const moy = faits.length ? Math.round((faits.reduce((s, t) => s + e.resultats[t.code].note, 0) / faits.length) * 10) / 10 : 0;
    $("#bilan-resume").textContent = faits.length
      ? `${faits.length} test(s) sur ${TESTS.length} réalisé(s) — note moyenne au dernier essai : ${fmtNote(moy)} / 20.`
      : "Aucun test réalisé pour l'instant.";
    let h = "<thead><tr><th>Recommandation</th><th class='g'>Test</th><th>Questions</th><th>Justes</th><th>Erreurs</th>" +
      "<th>Note /20</th><th>Meilleure note</th><th>Essais</th><th>Date</th></tr></thead><tbody>";
    for (const t of [...TESTS].sort((a, b) => !e.resultats[a.code] - !e.resultats[b.code])) {
      const r = e.resultats[t.code];
      h += `<tr class="${r ? classeNote(r.note) : "vide"}"><td>${t.groupe}</td><td class="g">${echappe(nomTest(t))}</td><td>${t.questions.length}</td>` +
        (r ? `<td>${r.vert}</td><td>${r.jaune}</td><td class="note">${fmtNote(r.note)}</td><td>${fmtNote(r.meilleur)}</td>` +
          `<td>${r.essais}</td><td>${dateFr(r.date)}</td>` : "<td colspan='6'>pas encore fait</td>") + "</tr>";
    }
    $("#bilan-table").innerHTML = h + "</tbody>";
    montre("bilan");
  }
  $("#bt-mon-bilan").addEventListener("click", afficheBilan);
  $("#bt-bilan-retour").addEventListener("click", afficheMenu);
  $("#bt-bilan-export").addEventListener("click", () => {
    const e = eleveCourant();
    if (!e) return;
    if (!Object.keys(e.resultats).length) return alert("Tu n'as encore terminé aucun test.");
    telecharge(`bilan_TEST_${e.nom}_${e.prenom}_${maintenant().slice(0, 10)}.csv`, lignesEleve(e));
  });

  // ---------- Espace formateur ----------
  let formateurOuvert = sessionStorage.getItem("testweb.formateur") === "1";
  let vueFormateur = "recap";                   // "recap" (tableau des élèves) ou "codes" (codes d'accès)
  function afficheFormateur() {
    const recap = formateurOuvert && vueFormateur === "recap", codes = formateurOuvert && vueFormateur === "codes";
    $("#form-code").style.display = formateurOuvert ? "none" : "";
    $("#form-tableau").style.display = recap ? "" : "none";
    $("#form-codes").style.display = codes ? "" : "none";
    document.querySelectorAll("#form-boutons .v-recap").forEach((b) => { b.style.display = recap ? "" : "none"; });
    document.querySelectorAll("#form-boutons .v-codes").forEach((b) => { b.style.display = codes ? "" : "none"; });
    if (!formateurOuvert) {
      $("#f-code").reset();
      $("#code-erreur").textContent = "";
      montre("formateur");
      setTimeout(() => $("#i-code").focus(), 50);
      return;
    }
    if (codes) return afficheCodes();
    const tous = eleves();
    const ids = Object.keys(tous).sort((a, b) =>
      (tous[a].classe + tous[a].nom + tous[a].prenom).localeCompare(tous[b].classe + tous[b].nom + tous[b].prenom, "fr"));
    const avecRes = ids.filter((id) => Object.keys(tous[id].resultats).length);
    $("#form-resume").textContent = `${ids.length} élève(s) enregistré(s) sur cet appareil, dont ${avecRes.length} avec au moins un test terminé.`;
    majCloud();
    let h = "<thead><tr><th class='g'>Élève</th><th>Classe</th><th>Faits</th>" +
      TESTS.map((t) => `<th title="${echappe(nomTest(t))} (${t.questions.length} questions)">${echappe(t.titre)}</th>`).join("") +
      "</tr></thead><tbody>";
    if (!ids.length) h += `<tr><td colspan="${TESTS.length + 3}" class="vide">Aucun élève pour l'instant. Importez les bilans envoyés par les élèves.</td></tr>`;
    for (const id of ids) {
      const e = tous[id];
      const n = TESTS.filter((t) => e.resultats[t.code]).length;
      h += `<tr><td class="g">${echappe(e.nom)} ${echappe(e.prenom)}</td><td>${echappe(e.classe)}</td><td>${n}/${TESTS.length}</td>` +
        TESTS.map((t) => {
          const r = e.resultats[t.code];
          return r ? `<td class="${classeNote(r.note)}" title="${echappe(nomTest(t))}&#10;Dernier essai : ${r.vert} juste(s), ${r.jaune} erreur(s) — ${fmtNote(r.note)} / 20&#10;Meilleure note : ${fmtNote(r.meilleur)} — ${r.essais} essai(s)&#10;${dateFr(r.date)}">${fmtNote(r.note)}</td>`
            : "<td></td>";
        }).join("") + "</tr>";
    }
    $("#form-table").innerHTML = h + "</tbody>";
    montre("formateur");
  }
  // ----- Codes d'accès : le formateur les crée ici, les publie dans js/acces.js, puis les donne aux élèves -----
  // Le brouillon (localStorage de ce poste) garde les codes en clair, que le site publié ne contient jamais :
  // { ajouts: [{ h, code, groupe, fin }] à publier, retraits: [h] à retirer, memo: { h: code } codes en clair }
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // 32 signes, sans 0/O ni 1/I (faciles à dicter)
  function codeAuHasard() {
    // 12 signes sur 32 = 32^12 (environ 1,2 x 10^18) possibilités : hors de portée d'une recherche exhaustive sur l'empreinte publiée.
    // (256 est un multiple de 32 : v % 32 est parfaitement uniforme, sans biais.)
    const s = Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => ALPHABET[v % 32]).join("");
    return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8);
  }
  // ----- Suivi de la mise en ligne -----
  // Le fichier js/acces.js chargé à l'ouverture de la page reste figé : il ne dit pas ce qui est en ligne MAINTENANT.
  // On relit donc le fichier du site publié (adresse unique à chaque lecture, pour passer outre tous les caches)
  // et on le compare à ce que le formateur veut publier. L'adresse est celle du site lui-même (pas de réglage à faire).
  const URL_ACCES_EN_LIGNE = /^https?:/.test(location.protocol) ? new URL("js/acces.js", location.href).href : "";
  const live = { codes: null, verifieA: 0, reussieA: 0, erreur: "", enCours: false };
  const hms = (t) => new Date(t).toLocaleTimeString("fr-FR");
  const duree = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return s < 60 ? s + " s" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s"; };
  function lisAcces(txt) {                       // lecture du fichier sans l'exécuter
    if (!/window\.ACCES\s*=/.test(txt)) throw new Error("fichier inattendu");
    const re = /\{\s*h:\s*"([0-9a-f]{64})"\s*,\s*groupe:\s*("(?:[^"\\]|\\.)*")\s*,\s*fin:\s*("(?:[^"\\]|\\.)*")\s*,?\s*\}/g;
    const out = []; let m;
    while ((m = re.exec(txt))) out.push({ h: m[1], groupe: JSON.parse(m[2]), fin: JSON.parse(m[3]) });
    if (out.length !== (txt.match(/\bh:\s*"[0-9a-f]{64}"/g) || []).length) throw new Error("lecture incomplète");
    return out;
  }
  const baseCodes = () => live.codes || codesPublies();     // ce qui est réellement en ligne (à défaut : le fichier local)
  const codesVisible = () => formateurOuvert && vueFormateur === "codes" && $("#ecran-formateur").classList.contains("actif");
  const nbEnAttente = () => { const d = lit(CLE_CODES, {}); return (d.ajouts || []).length + (d.retraits || []).length; };
  async function verifieEnLigne() {
    if (live.enCours) return;
    live.enCours = true; majStatut();
    try {
      if (!URL_ACCES_EN_LIGNE) throw new Error("site ouvert hors ligne (fichier local)");
      const r = await fetch(URL_ACCES_EN_LIGNE + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      live.codes = lisAcces(await r.text()); live.erreur = ""; live.reussieA = Date.now();
    } catch (e) { live.erreur = (e && e.message) || "échec"; }
    live.verifieA = Date.now(); live.enCours = false;
    if (codesVisible()) afficheCodes(); else majStatut();
  }
  function majStatut() {
    const el = $("#codes-statut");
    if (!el) return;
    const d = lit(CLE_CODES, {}), nb = (d.ajouts || []).length + (d.retraits || []).length;
    let k, titre, detail = "";
    if (live.enCours && !live.verifieA) { k = "attente"; titre = "⏳ Vérification de ce qui est en ligne…"; }
    else if (live.erreur) {
      k = "erreur"; titre = "⚠ Impossible de vérifier ce qui est en ligne";
      detail = `(${live.erreur}) ` + (live.codes
        ? `Les états ci-dessous datent de la dernière vérification réussie, à ${hms(live.reussieA)}, et peuvent être dépassés.`
        : "Les états ci-dessous viennent du fichier local et peuvent être faux.") +
        " Vérifiez la connexion : nouvel essai automatique toutes les 10 secondes.";
    } else if (nb) {
      k = "attente"; titre = `⏳ ${nb} modification(s) pas encore en ligne`;
      detail = d.copie
        ? `Contenu copié il y a ${duree(Date.now() - d.copie)}. Une fois « Publier sur GitHub.bat » terminé, comptez 30 à 90 secondes : cette page se met à jour toute seule.`
        : "Suivez les 3 étapes ci-dessous.";
    } else { k = "ok"; titre = "✔ À jour : tout ce qui est ci-dessous est bien en ligne"; }
    if (live.verifieA && !live.erreur) detail += ` Vérifié à ${hms(live.verifieA)}${live.enCours ? " (nouvelle vérification…)" : ""}.`;
    el.className = "statut " + k;
    $("#codes-statut-titre").textContent = titre;
    $("#codes-statut-detail").textContent = detail.trim();
    $("#codes-etapes").style.display = nb ? "" : "none";
    const bv = $("#bt-codes-verifier");
    bv.disabled = live.enCours; bv.textContent = live.enCours ? "⏳ Vérification…" : "🔄 Vérifier maintenant";
  }
  setInterval(() => { if (codesVisible()) majStatut(); }, 1000);
  setInterval(() => { if (codesVisible() && !live.enCours && (nbEnAttente() || live.erreur || !live.verifieA)) verifieEnLigne(); }, 10000);

  function lignesCodes() {
    const d = lit(CLE_CODES, {});
    d.ajouts = d.ajouts || []; d.retraits = d.retraits || []; d.memo = d.memo || {};
    const enLigne = new Set(baseCodes().map((c) => c.h));
    // ce qui est désormais en ligne n'est plus « à publier » ; un retrait effectué n'est plus « à retirer »
    d.ajouts = d.ajouts.filter((a) => { if (enLigne.has(a.h)) { d.memo[a.h] = a.code; return false; } return true; });
    d.retraits = d.retraits.filter((h) => enLigne.has(h));
    if (!d.ajouts.length && !d.retraits.length) delete d.copie;
    ecrit(CLE_CODES, d);
    const l = baseCodes().map((c) => ({ ...c, code: d.memo[c.h] || "", etat: d.retraits.includes(c.h) ? "retrait" : "ligne" }));
    d.ajouts.forEach((a) => l.push({ h: a.h, groupe: a.groupe, fin: a.fin, code: a.code, etat: "ajout" }));
    return { d, l };
  }
  // Contenu du fichier js/acces.js : codes en ligne (sauf retraits) + nouveaux codes, en empreintes seulement
  function contenuAcces() {
    const garde = lignesCodes().l.filter((c) => c.etat !== "retrait");
    const lignes = garde.map((c) => `    { h: "${c.h}", groupe: ${JSON.stringify(c.groupe || "")}, fin: ${JSON.stringify(c.fin || "")} },`);
    return "/* Codes d'accès des élèves — fichier produit par l'espace formateur le " + dateFr(aujourdhui()) + ".\n" +
      "   Il ne contient que des empreintes SHA-256 : les codes eux-mêmes n'y figurent pas.\n" +
      "   Liste vide = accès libre aux tests. */\n" +
      "window.ACCES = {\n  codes: [\n" + lignes.join("\n") + (lignes.length ? "\n" : "") + "  ],\n};\n";
  }
  function afficheCodes() {
    const { d, l } = lignesCodes();
    const nbLigne = l.filter((c) => c.etat !== "ajout").length;
    $("#codes-resume").textContent = nbLigne
      ? `${nbLigne} code(s) en ligne : les élèves doivent en saisir un pour passer les tests.`
      : "Aucun code en ligne : pour l'instant, tout le monde peut entrer. Créez un code, puis publiez-le.";
    majStatut();
    if (!live.verifieA && !live.enCours) verifieEnLigne();
    const bt = (act, h, txt) => `<button class="mini" data-act="${act}" data-h="${h}">${txt}</button>`;
    let h = "<thead><tr><th class='g'>Classe ou groupe</th><th>Code à donner aux élèves</th><th>Valable jusqu'au</th><th>État</th><th></th></tr></thead><tbody>";
    if (!l.length) h += "<tr><td colspan='5' class='vide'>Aucun code pour l'instant.</td></tr>";
    for (const c of l) {
      const etat = { ligne: "En ligne", ajout: "À publier", retrait: "À retirer" }[c.etat] + (c.etat !== "ajout" && expire(c) ? " · expiré" : "");
      const code = c.code ? `<span class="code-clair">${echappe(c.code)}</span>` : "<span class='vide' title='Ce code a été créé sur un autre appareil : seule son empreinte est connue ici.'>inconnu sur ce poste</span>";
      h += `<tr class="etat-${c.etat}"><td class="g">${echappe(c.groupe) || "—"}</td><td>${code}</td><td>${c.fin ? dateFr(c.fin) : "sans limite"}</td>` +
        `<td>${etat}</td><td class="actions">${c.code ? bt("copier", c.h, "Copier") : bt("memo", c.h, "Saisir le code")}` +
        (c.etat === "ligne" ? bt("retirer", c.h, "Retirer") : c.etat === "retrait" ? bt("annuler", c.h, "Annuler le retrait") : bt("supprimer", c.h, "Supprimer")) + "</td></tr>";
    }
    $("#codes-table").innerHTML = h + "</tbody>";
    montre("formateur");
  }
  $("#codes-table").addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-act]");
    if (!b) return;
    const { d, l } = lignesCodes(), h = b.dataset.h, c = l.find((x) => x.h === h);
    if (b.dataset.act === "memo") {      // retrouver un code créé ailleurs : on le tape, on vérifie son empreinte
      const saisie = prompt("Tapez ici le code d'accès de cette ligne pour le mémoriser sur ce poste :");
      if (!saisie) return;
      if (empreinteCode(saisie) !== h) return alert("Ce n'est pas le code de cette ligne.");
      d.memo[h] = saisie.trim().toUpperCase();
      ecrit(CLE_CODES, d);
      return afficheCodes();
    }
    if (b.dataset.act === "copier") {
      if (navigator.clipboard) navigator.clipboard.writeText(c.code).then(() => { b.textContent = "Copié ✓"; }, () => prompt("Copiez le code :", c.code));
      else prompt("Copiez le code :", c.code);
      return;
    }
    if (b.dataset.act === "retirer") d.retraits.push(h);
    else if (b.dataset.act === "annuler") d.retraits = d.retraits.filter((x) => x !== h);
    else if (b.dataset.act === "supprimer") d.ajouts = d.ajouts.filter((x) => x.h !== h);
    ecrit(CLE_CODES, d);
    afficheCodes();
  });
  $("#f-codes").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const err = $("#codes-erreur"), groupe = $("#c-groupe").value.trim().toUpperCase(), fin = $("#c-fin").value;
    const code = $("#c-code").value.trim().toUpperCase() || codeAuHasard();
    if (normCode(code).length < 4) { err.textContent = "Le code doit avoir au moins 4 lettres ou chiffres."; return; }
    if (fin && fin < aujourdhui()) { err.textContent = "La date de fin est déjà passée."; return; }
    const h = empreinteCode(code), { d, l } = lignesCodes();
    if (l.some((c) => c.h === h)) { err.textContent = "Ce code existe déjà."; return; }
    d.ajouts.push({ h, code, groupe, fin });
    ecrit(CLE_CODES, d);
    err.textContent = "";
    $("#f-codes").reset();
    afficheCodes();
  });
  // Copie du contenu d'acces.js dans le presse-papiers : « Publier sur GitHub.bat » le lit directement,
  // ce qui évite les navigateurs qui bloquent ou déplacent le téléchargement d'un fichier .js
  $("#bt-codes-copier").addEventListener("click", async (ev) => {
    const b = ev.currentTarget, texte = contenuAcces();
    let ok = false;
    try { await navigator.clipboard.writeText(texte); ok = true; } catch {
      const t = document.createElement("textarea");
      t.value = texte; document.body.appendChild(t); t.select();
      try { ok = document.execCommand("copy"); } catch { /* refusé */ }
      t.remove();
    }
    if (ok) { const { d } = lignesCodes(); d.copie = Date.now(); ecrit(CLE_CODES, d); }
    b.textContent = ok ? "Copié ✓" : "Copie impossible : utilisez Télécharger";
    setTimeout(() => { b.textContent = "📋 Copier le contenu"; }, 5000);
    majStatut();
  });
  $("#bt-codes-verifier").addEventListener("click", verifieEnLigne);
  $("#bt-codes-telecharger").addEventListener("click", () => telechargeTexte("acces.js", contenuAcces(), "text/javascript;charset=utf-8"));
  $("#bt-form-codes").addEventListener("click", () => { vueFormateur = "codes"; afficheFormateur(); });
  $("#bt-form-recap").addEventListener("click", () => { vueFormateur = "recap"; afficheFormateur(); chargeDepuisSheet(false); });

  // ----- Résultats des élèves, relus depuis la feuille Google (envoyés automatiquement par les élèves) -----
  const CLE_LECTURE = "testweb.cle";          // clé de lecture du script Google, retenue sur le poste du formateur
  let cloudEnCours = false, cloudMsg = "";
  const recapVisible = () => formateurOuvert && vueFormateur === "recap" && $("#ecran-formateur").classList.contains("actif");
  function majCloud() {
    const l = $("#cloud-ligne");
    if (!l) return;
    l.style.display = syncActive() ? "" : "none";
    $("#cloud-etat").textContent = cloudMsg;
    $("#bt-form-cloud").disabled = cloudEnCours;
  }
  async function chargeDepuisSheet(redemanderCle) {
    if (!syncActive() || cloudEnCours) return;
    let cle = "";
    try { cle = localStorage.getItem(CLE_LECTURE) || ""; } catch { /* navigation privée */ }
    if (!cle || redemanderCle) {
      cle = (prompt("Clé de lecture de la feuille Google (la valeur de CLE_LECTURE écrite dans le script) :") || "").trim();
      if (!cle) return;
    }
    cloudEnCours = true; cloudMsg = "Chargement depuis Google Sheets…"; majCloud();
    try {
      const rep = await postSync({ action: "lire", cle });
      if (!rep || !rep.ok) {
        if (rep && rep.erreur === "cle") { try { localStorage.removeItem(CLE_LECTURE); } catch { /* rien */ } throw new Error("clé de lecture refusée"); }
        throw new Error((rep && rep.erreur) || "réponse inattendue");
      }
      try { localStorage.setItem(CLE_LECTURE, cle); } catch { /* rien */ }
      const recus = Math.max(0, rep.lignes.length - 1);
      const maj = recus ? importe(rep.lignes) : 0;
      cloudMsg = `${recus} résultat(s) dans la feuille, ${maj} nouveau(x) ou mis à jour — ${hms(Date.now())}`;
    } catch (err) { cloudMsg = "⚠ " + messageErreur(err); }
    cloudEnCours = false;
    if (recapVisible()) afficheFormateur(); else majCloud();
  }
  $("#bt-form-cloud").addEventListener("click", () => chargeDepuisSheet(false));
  $("#bt-form-cle").addEventListener("click", () => chargeDepuisSheet(true));       // changer la clé de lecture

  $("#bt-formateur").addEventListener("click", () => { vueFormateur = "recap"; afficheFormateur(); });
  $("#f-code").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (codeFormateurOk($("#i-code").value)) {
      formateurOuvert = true;
      sessionStorage.setItem("testweb.formateur", "1");
      afficheFormateur();
      chargeDepuisSheet(false);
    } else $("#code-erreur").textContent = "Code incorrect.";
  });
  $("#bt-form-retour").addEventListener("click", () => {
    formateurOuvert = false;
    sessionStorage.removeItem("testweb.formateur");
    montre("accueil");
  });
  $("#i-import").addEventListener("change", async (ev) => {
    let total = 0;
    const erreurs = [];
    for (const f of ev.target.files) {
      try { total += importe(lisCSV(await f.text())); } catch (err) { erreurs.push(`${f.name} : ${err.message}`); }
    }
    ev.target.value = "";
    afficheFormateur();
    alert(`${total} résultat(s) importé(s).` + (erreurs.length ? "\n\nFichiers ignorés :\n" + erreurs.join("\n") : ""));
  });
  $("#bt-form-export").addEventListener("click", () => {
    const tous = eleves();
    const lignes = Object.values(tous).flatMap(lignesEleve);
    if (!lignes.length) return alert("Aucun résultat à exporter.");
    telecharge(`recapitulatif_TEST_${maintenant().slice(0, 10)}.csv`, lignes);
  });
  $("#bt-form-effacer").addEventListener("click", () => {
    if (confirm("Effacer TOUS les élèves et leurs résultats enregistrés sur cet appareil ?\nCette action est définitive. Pensez à exporter avant.")) {
      ecrit(CLE_ELEVES, {});
      courant = null;
      ecrit(CLE_COURANT, null);
      afficheFormateur();
    }
  });
  document.querySelectorAll(".bt-quitter").forEach((b) => b.addEventListener("click", () => {
    if (ecranCourant !== "question" || confirm("Abandonner ce test ? Ta progression sera perdue et rien ne sera enregistré.")) afficheMenu();
  }));

  // ---------- Test ----------
  let test = null, nq = 0, vert = 0, jaune = 0, termine = false;
  let ordre = [];                              // ordre de passage des questions (tiré au hasard)
  const Q = (n) => test.questions[ordre[n]];   // n-ième question dans l'ordre de l'élève

  // Mélange de Fisher-Yates : chaque élève (et chaque nouvel essai) a un ordre différent
  function melange(n) {
    const t = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [t[i], t[j]] = [t[j], t[i]];
    }
    return t;
  }

  function ouvreTest(t) {
    test = t;
    ordre = melange(t.questions.length);
    $("#intro-img").src = IMG(t.accueil);
    precharge(Q(0));
    montre("intro");
  }
  $("#bt-go").addEventListener("click", () => { nq = 0; vert = 0; jaune = 0; afficheQuestion(); });

  function precharge(q) { if (q) new Image().src = IMG(q.i); }

  function afficheQuestion() {
    const q = Q(nq);
    const [x, y, w, h] = [20, 50, 1220, 680];       // cadre de l'image dans FEN_AM1 (même cadre pour les 5 tests)
    const img = $("#q-img");
    Object.assign(img.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    img.src = IMG(q.i);
    img.alt = `Question ${nq + 1} sur ${test.questions.length}`;

    // Les images portent leur numéro d'origine (porte-documents à gauche, « 6 /100 » en bas à droite) :
    // on les recouvre avec le rang réel de la question dans l'ordre mélangé.
    const px = (ix, iy) => [x + (ix * w) / 1200, y + (iy * h) / 648];
    const [c1x, c1y] = px(80, 148), [c2x, c2y] = px(153, 196);      // assez large pour « 100 »
    Object.assign($("#q-num").style, { left: c1x + "px", top: c1y + "px", width: c2x - c1x + "px", height: c2y - c1y + "px",
      fontSize: nq + 1 >= 100 ? "29px" : nq + 1 >= 10 ? "36px" : "" });
    $("#q-num").textContent = nq + 1;
    const [p1x, p1y] = px(1022, 602), [p2x, p2y] = px(1092, 623);
    Object.assign($("#q-page").style, { left: p1x + "px", top: p1y + "px", width: p2x - p1x + "px", height: p2y - p1y + "px" });
    $("#q-page").textContent = `${nq + 1} /${test.questions.length}`;

    const zone = $("#q-reponses");
    zone.innerHTML = "";
    q.b.forEach(([bx, by], k) => {
      const b = document.createElement("button");
      b.className = "rep";
      b.textContent = "ABC"[k];
      b.style.left = bx + "px";
      b.style.top = by + "px";
      b.setAttribute("aria-label", "Réponse " + "ABC"[k]);
      b.addEventListener("click", () => repond(k));
      zone.appendChild(b);
    });
    termine = false;
    $("#bt-suivant").style.display = "none";
    precharge(Q(nq + 1));
    montre("question");
  }

  // Règle d'origine : UNE réponse par question, définitive. Aucune correction n'est affichée (c'est une évaluation) :
  // les trois boutons se grisent, celui de l'élève reste repérable, et le bouton « + » apparaît.
  function repond(k) {
    if (termine) return;
    termine = true;
    if (k === Q(nq).ok) vert++; else jaune++;
    document.querySelectorAll("#q-reponses .rep").forEach((b, i) => {
      b.disabled = true;
      b.classList.toggle("choisi", i === k);
    });
    const s = $("#bt-suivant");
    s.style.display = "";
    s.focus({ preventScroll: true });
  }

  $("#bt-suivant").addEventListener("click", () => {
    nq++;
    if (nq < test.questions.length) afficheQuestion();
    else afficheFin();
  });

  // ---------- Fin du test ----------
  function afficheFin() {
    const note = calculeNote(vert, jaune);
    $("#fin-img").src = IMG(test.fin);
    $("#fin-titre").textContent = `${test.titre} · ${test.sous}`;
    $("#fin-note-val").textContent = fmtNote(note);
    $("#fin-note-val").parentElement.className = "note-val " + classeNote(note);
    $("#fin-vert").textContent = vert;
    $("#fin-jaune").textContent = jaune;
    enregistre(test.code, vert, jaune);
    montre("fin");
    envoieResultats();
  }
  $("#bt-fin").addEventListener("click", afficheMenu);
  $("#bt-recommencer").addEventListener("click", () => ouvreTest(test));

  // ---------- Clavier : A/B/C pour répondre, Entrée pour continuer ----------
  addEventListener("keydown", (e) => {
    // Entrée sur un bouton qui a le focus : le navigateur s'en charge déjà
    if (e.key === "Enter" && document.activeElement && document.activeElement.tagName === "BUTTON") return;
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;   // saisie du nom ou du code
    if (ecranCourant === "question") {
      const k = "abc".indexOf(e.key.toLowerCase());
      if (k >= 0 && k < Q(nq).b.length) repond(k);
      else if (e.key === "Enter" && termine) $("#bt-suivant").click();
    } else if (ecranCourant === "intro" && e.key === "Enter") $("#bt-go").click();
    else if (ecranCourant === "accueil" && e.key === "Enter") acceder();
  });

  montre("accueil");
})();
