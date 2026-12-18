const DATA = window.ESSOR;
const view = document.getElementById("view");
const tabs = document.getElementById("tabs");
const state = {
  tab: "accueil",
  level: 1,
  lesson: null,
  theme: "Tous",
  quiz: null,
  atelier: null,
  ssi: null,
  round: null,
  crise: null,
  peda: null,
  classe: null,
  extinct: null,
};

const TAB_LIST = [
  ["accueil", "Accueil"],
  ["cours", "Cours"],
  ["qcm", "QCM"],
  ["examen", "Examen blanc"],
  ["ateliers", "Simulateurs"],
  ["formateur", "Mode formateur"],
  ["fiches", "Fiches"],
];

const ATELIERS = [
  ["ssi", "Tableau SSI", "Alarme, dérangement, levée de doute et mise en sécurité."],
  ["ronde", "Ronde et sinistre", "Anomalies, main courante et découverte d’un feu, comme à l’épreuve du SSIAP 1."],
  ["alerte", "Message d’alerte", "Composer l’appel des secours à partir d’une situation."],
  ["extincteur", "Choix d’extincteur", "Associer un feu naissant au moyen adapté."],
  ["classement", "Classement", "Type selon l’activité, catégorie selon l’effectif."],
  ["sprinkleur", "Poste sprinkleur", "Sources, vanne de barrage et départ de pompe."],
  ["permis", "Permis de feu", "Mesures avant, pendant et après des travaux par points chauds."],
  ["crise", "PC de crise", "Trois incidents au moins, priorités et main courante du SSIAP 2."],
  ["peda", "Séquence pédagogique", "Préparer 15 minutes, puis tenir le temps de l’oral SSIAP 2."],
  ["notice", "Notice SSIAP 3", "Plan de rédaction sur un groupement fictif non isolé."],
  ["commission", "Commission", "Documents et points à préparer avant une visite."],
];

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[ch]));
}

function saveProgress(entry) {
  const all = JSON.parse(localStorage.getItem("essor-progress") || "[]");
  all.unshift({ ...entry, at: new Date().toISOString() });
  localStorage.setItem("essor-progress", JSON.stringify(all.slice(0, 40)));
}

function progress() {
  return JSON.parse(localStorage.getItem("essor-progress") || "[]");
}

function levelButtons() {
  return [1, 2, 3].map((n) =>
    `<button type="button" class="${state.level === n ? "primary" : "ghost"}" data-level="${n}">SSIAP ${n}</button>`
  ).join("");
}

function renderTabs() {
  tabs.innerHTML = TAB_LIST.map(([id, label]) =>
    `<button type="button" data-tab="${id}" class="${state.tab === id ? "on" : ""}">${label}</button>`
  ).join("");
}

function render() {
  renderTabs();
  const draw = {
    accueil: renderHome,
    cours: renderCourses,
    qcm: () => renderQuiz(false),
    examen: () => renderQuiz(true),
    ateliers: renderAteliers,
    formateur: renderTrainer,
    fiches: renderSheets,
  }[state.tab];
  draw();
}

function renderHome() {
  const hist = progress();
  const counts = [1, 2, 3].map((n) => pool(n).length);
  view.innerHTML = `
    <p class="muted">Outil de séance pour former des SSIAP 1, 2 et 3 : cours calés sur les parties du référentiel, QCM originaux, examens blancs au format de l’écrit, et simulateurs de poste. Ce n’est ni l’examen officiel ni une banque de questions d’examen.</p>
    <div class="row">${levelButtons()}</div>
    <div class="grid">
      ${[1, 2, 3].map((n) => {
        const L = DATA.levels[n];
        return `<article class="card"><h2>${esc(L.title)}</h2><p>${esc(L.role)}</p><p class="muted">${esc(L.hours)} · ${esc(L.group)}</p><p class="muted">${esc(L.exam)}</p><p>${pool(n).length} questions dans la banque</p><button type="button" class="primary" data-open="${n}">Ouvrir le parcours</button></article>`;
      }).join("")}
    </div>
    <h2>Ce que vous pouvez faire en séance</h2>
    <div class="grid">
      <article class="card"><h3>Projeter un cours</h3><p>Chaque séquence a un objectif, un déroulé, un tableau, les erreurs fréquentes et des questions orales.</p></article>
      <article class="card"><h3>Faire travailler</h3><p>QCM avec correction, examen chronométré, classement, extincteurs, message d’alerte.</p></article>
      <article class="card"><h3>Simuler le poste</h3><p>Tableau SSI, ronde avec sinistre, sprinkleur, permis de feu, PC de crise.</p></article>
      <article class="card"><h3>Préparer l’épreuve</h3><p>SSIAP 1 : ${counts[0]} questions. SSIAP 2 : ${counts[1]}. SSIAP 3 : ${counts[2]}. Séquence orale et notice.</p></article>
    </div>
    <h2>Derniers résultats</h2>
    ${hist.length ? `<ul>${hist.map((h) => `<li>${esc(h.label)} · ${esc(h.score)}</li>`).join("")}</ul>` : `<p class="muted">Aucun résultat pour cette session de navigateur.</p>`}
  `;
}

function renderCourses() {
  const L = DATA.levels[state.level];
  if (state.lesson) {
    const lesson = L.lessons.find((item) => item.id === state.lesson);
    if (lesson) {
      view.innerHTML = `
        <div class="row"><button type="button" class="ghost" id="backLessons">Toutes les séquences</button><button type="button" class="ghost" id="printView">Imprimer</button></div>
        <p class="kicker">${esc(lesson.part)}</p>
        <h2>${esc(lesson.title)}</h2>
        <p class="muted">Durée indicative : ${esc(lesson.duration)}</p>
        <article class="panel lesson"><h3>Objectifs</h3><ul>${lesson.objectives.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>
        <article class="panel lesson"><h3>Déroulé à enseigner</h3><ul>${lesson.teach.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>
        <article class="panel lesson"><h3>Au tableau</h3><ul>${lesson.board.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>
        <article class="panel lesson"><h3>Erreurs fréquentes</h3><ul>${lesson.mistakes.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>
        <article class="panel lesson"><h3>Questions orales</h3><ul>${lesson.oral.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>
      `;
      return;
    }
  }
  view.innerHTML = `
    <div class="row">${levelButtons()}</div>
    <h2>${esc(L.title)} · ${esc(L.role)}</h2>
    <p class="muted">${esc(L.hours)} · ${esc(L.group)}</p>
    <p class="muted">${esc(L.prereq)}</p>
    <p class="muted">${esc(L.exam)}</p>
    <div class="grid">
      ${L.lessons.map((lesson) => `
        <article class="card">
          <p class="kicker">${esc(lesson.part)}</p>
          <h3>${esc(lesson.title)}</h3>
          <p class="muted">${esc(lesson.duration)} · ${lesson.objectives.length} objectifs</p>
          <button type="button" class="primary" data-lesson="${esc(lesson.id)}">Ouvrir la séquence</button>
        </article>
      `).join("")}
    </div>
  `;
}

function pool(level, theme) {
  return DATA.questions.filter((q) => q.level === level && (!theme || theme === "Tous" || q.theme === theme));
}

function themes(level) {
  return ["Tous", ...new Set(pool(level).map((q) => q.theme))];
}

function startQuiz(exam) {
  const source = exam ? pool(state.level) : pool(state.level, state.theme);
  const wanted = exam ? DATA.levels[state.level].examCount : Math.min(10, source.length);
  const picked = [...source].sort(() => Math.random() - 0.5);
  state.quiz = {
    exam,
    items: picked.slice(0, wanted),
    index: 0,
    answers: [],
    ends: exam ? Date.now() + DATA.levels[state.level].examMinutes * 60 * 1000 : null,
    saved: false,
  };
}

function renderQuiz(exam) {
  if (!state.quiz || state.quiz.exam !== exam) {
    const list = themes(state.level);
    view.innerHTML = `
      <div class="row">${levelButtons()}</div>
      <h2>${exam ? "Examen blanc" : "QCM d’entraînement"} · SSIAP ${state.level}</h2>
      <p class="muted">${exam
        ? `${DATA.levels[state.level].examCount} questions tirées au hasard, ${DATA.levels[state.level].examMinutes} minutes, sans correction avant la fin.`
        : "10 questions, correction immédiate. Filtrez par thème pour une séquence de cours."}</p>
      <p class="muted">Questions rédigées pour les cours Essor Conception. L’épreuve officielle peut admettre plusieurs réponses ; ici chaque question a une seule réponse attendue. ${esc(DATA.levels[state.level].exam)}</p>
      ${exam ? "" : `<label for="theme">Thème</label><select id="theme">${list.map((t) => `<option ${t === state.theme ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>`}
      <p>${exam ? pool(state.level).length : pool(state.level, state.theme).length} questions disponibles.</p>
      <button type="button" class="primary" id="startQuiz">Commencer</button>
    `;
    return;
  }
  const quiz = state.quiz;
  if (quiz.index >= quiz.items.length || (quiz.ends && Date.now() > quiz.ends)) {
    const good = quiz.answers.filter((x) => x.ok).length;
    const total = quiz.items.length;
    const note = total ? Math.round((good / total) * 20) : 0;
    if (!quiz.saved) {
      saveProgress({ label: `${exam ? "Examen" : "QCM"} SSIAP ${state.level}`, score: `${good}/${total} · ${note}/20` });
      quiz.saved = true;
    }
    const missed = quiz.items.slice(quiz.answers.length);
    view.innerHTML = `
      <h2>Résultat</h2>
      <p class="score">${good} / ${total} · ${note}/20</p>
      <p class="muted">${note < 12 ? "Sous le seuil de 12/20 retenu pour l’épreuve écrite." : "Au niveau du seuil de 12/20 de l’épreuve écrite."}</p>
      <div>${quiz.answers.map((item, i) => `<article class="panel"><strong>${i + 1}. ${esc(item.q)}</strong><p>${item.ok ? "Juste" : "À revoir"} · ${esc(item.why)}</p></article>`).join("")}</div>
      ${missed.length ? `<p class="muted">${missed.length} question(s) non traitée(s), le temps étant écoulé.</p>` : ""}
      <button type="button" class="primary" id="again">Recommencer</button>
    `;
    return;
  }
  const item = quiz.items[quiz.index];
  const left = quiz.ends ? Math.max(0, Math.ceil((quiz.ends - Date.now()) / 1000)) : null;
  view.innerHTML = `
    <p class="muted">Question ${quiz.index + 1} / ${quiz.items.length}${left !== null ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : ""} · ${esc(item.theme)}</p>
    <h2>${esc(item.q)}</h2>
    ${item.choices.map((c, i) => `<button type="button" class="choice" data-choice="${i}">${esc(c)}</button>`).join("")}
    <p class="muted" id="why"></p>
  `;
}

function renderAteliers() {
  if (!state.atelier) {
    view.innerHTML = `
      <h2>Simulateurs et ateliers</h2>
      <p class="muted">Chaque atelier se tient en salle, avec ou sans projection. Les scénarios sont fictifs.</p>
      <div class="grid">
        ${ATELIERS.map(([id, title, text]) => `
          <article class="card"><h3>${title}</h3><p class="muted">${text}</p><button type="button" class="primary" data-atelier="${id}">Ouvrir</button></article>
        `).join("")}
      </div>
    `;
    return;
  }
  const draw = {
    ssi: renderSsi,
    ronde: renderRound,
    alerte: renderAlert,
    extincteur: renderExtinct,
    classement: renderClassement,
    sprinkleur: renderSprinkler,
    permis: renderPermis,
    crise: renderCrise,
    peda: renderPeda,
    notice: renderNotice,
    commission: renderCommission,
  }[state.atelier];
  draw();
}

function backAteliers() {
  return `<div class="row"><button type="button" class="ghost" id="backAteliers">Tous les simulateurs</button></div>`;
}

function renderSsi() {
  if (!state.ssi) {
    state.ssi = {
      zones: [
        { name: "Hall RDC", alarm: false, fault: false },
        { name: "Cuisine", alarm: false, fault: false },
        { name: "Archives N2", alarm: false, fault: false },
        { name: "Parking", alarm: false, fault: false },
      ],
      ack: false,
      doubt: null,
      secured: false,
      log: ["Tableau en veille. Aucune alarme."],
    };
  }
  const s = state.ssi;
  const alarm = s.zones.some((z) => z.alarm);
  view.innerHTML = `
    ${backAteliers()}
    <h2>Simulateur de tableau SSI</h2>
    <p class="muted">Cliquez une zone pour déclencher une alarme. Acquittez, levez le doute, puis commandez la mise en sécurité seulement si le feu est confirmé. Un réarmement trop tôt est refusé.</p>
    <div class="ssi">
      <div>
        <div class="zones">
          ${s.zones.map((z, i) => `<button type="button" class="zone ${z.alarm ? "alarm" : ""} ${z.fault ? "fault" : ""}" data-zone="${i}"><strong>${esc(z.name)}</strong><br>${z.alarm ? "Alarme feu" : z.fault ? "Dérangement" : "Normal"}</button>`).join("")}
        </div>
        <div class="row">
          <button type="button" class="ghost" id="fault">Dérangement archives</button>
          <button type="button" class="primary" id="ack">Acquitter</button>
          <button type="button" class="ghost" id="doubtYes">Levée de doute : feu confirmé</button>
          <button type="button" class="ghost" id="doubtNo">Levée de doute : alarme infirmée</button>
          <button type="button" class="ghost" id="secure">Mise en sécurité</button>
          <button type="button" class="ghost" id="resetSsi">Réarmer</button>
        </div>
      </div>
      <aside class="panel">
        <p><span class="lamp ${alarm ? "on" : ""}"></span>Alarme feu</p>
        <p><span class="lamp ${s.zones.some((z) => z.fault) ? "warn" : ""}"></span>Dérangement</p>
        <p><span class="lamp ${s.secured ? "on" : ""}"></span>Mise en sécurité</p>
        <p>${s.ack ? "Signal sonore acquitté." : "Signal sonore actif dès la première alarme."}</p>
        <div class="log">${s.log.map((l) => `<p>${esc(l)}</p>`).join("")}</div>
      </aside>
    </div>
  `;
}

function newRound() {
  const spots = [
    { name: "Issue du hall", anomaly: true, detail: "Cartons devant l’issue" },
    { name: "Extincteur niveau 1", anomaly: true, detail: "Extincteur absent" },
    { name: "Porte coupe-feu cuisine", anomaly: true, detail: "Porte calée" },
    { name: "Éclairage d’évacuation", anomaly: true, detail: "Bloc en défaut" },
    { name: "Local technique", anomaly: false, detail: "Fermé, accès dégagé" },
    { name: "RIA du couloir", anomaly: false, detail: "Accessible" },
    Math.random() > 0.5
      ? { name: "Escalier de secours", anomaly: true, detail: "Encombré par un chariot" }
      : { name: "Escalier de secours", anomaly: false, detail: "Libre" },
    { name: "Déclencheur manuel", anomaly: false, detail: "Accessible" },
  ];
  state.round = { spots, found: {}, phase: "ronde", note: "" };
}

function renderRound() {
  if (!state.round) newRound();
  const r = state.round;
  if (r.phase === "sinistre") {
    view.innerHTML = `
      ${backAteliers()}
      <h2>Sinistre découvert</h2>
      <p>En fin de ronde, une odeur de brûlé vient de la réserve. La porte est chaude. Deux personnes sont encore dans le couloir.</p>
      <p class="muted">Choisissez les actions, puis validez. L’ordre attendu : protéger, alerter, puis seulement ensuite envisager l’attaque si c’est possible.</p>
      ${["Faire éloigner les personnes du couloir", "Donner l’alerte au PC", "Ouvrir la porte chaude pour voir le foyer", "Rendre compte de l’emplacement", "Noter l’heure sur la main courante"].map((item, i) => `
        <label class="row"><input type="checkbox" data-fire="${i}" /> ${esc(item)}</label>
      `).join("")}
      <div class="row">
        <button type="button" class="primary" id="fireDone">Valider la conduite</button>
        <button type="button" class="ghost" id="newRound">Nouvelle ronde</button>
      </div>
      <p id="fireOut" class="muted"></p>
    `;
    return;
  }
  view.innerHTML = `
    ${backAteliers()}
    <h2>Ronde et main courante</h2>
    <p class="muted">Parcourez les points. Cochez seulement ceux qui présentent une anomalie, puis rédigez la main courante.</p>
    <div class="panel">
      ${r.spots.map((spot, i) => `
        <label class="row"><input type="checkbox" data-round="${i}" ${r.found[i] ? "checked" : ""}/> ${esc(spot.name)} — ${esc(spot.detail)}</label>
      `).join("")}
    </div>
    <label for="mc">Main courante sur une anomalie</label>
    <textarea id="mc" rows="5" placeholder="Heure, lieu, anomalie, action, information du PC.">${esc(r.note)}</textarea>
    <div class="row">
      <button type="button" class="primary" id="saveRound">Corriger la ronde</button>
      <button type="button" class="ghost" id="newRound">Nouvelle ronde</button>
    </div>
    <p id="roundOut" class="muted"></p>
  `;
}

function renderAlert() {
  view.innerHTML = `
    ${backAteliers()}
    <h2>Message d’alerte</h2>
    <article class="panel"><p>Situation : 21 h 10. Fumée dans la réserve du magasin, 14 rue des Halles, accès par la cour. Deux agents sur place. Coupure électrique non faite. Personne blessée non signalée.</p></article>
    <div class="grid">
      ${["Adresse et accès", "Nature du sinistre", "Personnes concernées", "Risques particuliers", "Point d’accueil"].map((label, i) => `
        <label>${esc(label)}<input data-alert="${i}" /></label>
      `).join("")}
    </div>
    <button type="button" class="primary" id="checkAlert">Vérifier le message</button>
    <p id="alertOut" class="muted"></p>
  `;
}

function renderExtinct() {
  if (!state.extinct) state.extinct = { i: 0, ok: 0 };
  const item = DATA.extincteurs[state.extinct.i];
  if (!item) {
    view.innerHTML = `${backAteliers()}<h2>Choix d’extincteur</h2><p class="score">${state.extinct.ok} / ${DATA.extincteurs.length}</p><button type="button" class="primary" id="resetExt">Recommencer</button>`;
    return;
  }
  const choices = ["Eau pulvérisée", "Classe F", "CO2", "Poudre", "Poudre D"];
  view.innerHTML = `
    ${backAteliers()}
    <h2>Choix d’extincteur</h2>
    <p class="muted">Situation ${state.extinct.i + 1} / ${DATA.extincteurs.length}</p>
    <article class="panel"><p>${esc(item.feu)}</p></article>
    ${choices.map((c) => `<button type="button" class="choice" data-ext="${esc(c)}">${esc(c)}</button>`).join("")}
    <p id="extOut" class="muted"></p>
  `;
}

function renderClassement() {
  if (!state.classe) state.classe = { step: 0, ok: 0 };
  const types = DATA.classements;
  const cats = DATA.categories;
  const total = types.length + cats.length;
  if (state.classe.step >= total) {
    view.innerHTML = `${backAteliers()}<h2>Classement</h2><p class="score">${state.classe.ok} / ${total}</p><button type="button" class="primary" id="resetClass">Recommencer</button>`;
    return;
  }
  if (state.classe.step < types.length) {
    const item = types[state.classe.step];
    view.innerHTML = `
      ${backAteliers()}
      <h2>Type d’ERP</h2>
      <p class="muted">Exercice ${state.classe.step + 1} / ${total}</p>
      <article class="panel"><p>${esc(item.q)}</p></article>
      <div class="row">${["J", "L", "M", "N", "O", "R", "U", "W", "X"].map((t) => `<button type="button" class="ghost" data-type="${t}">${t}</button>`).join("")}</div>
      <p id="classOut" class="muted"></p>
    `;
    return;
  }
  const item = cats[state.classe.step - types.length];
  view.innerHTML = `
    ${backAteliers()}
    <h2>Catégorie</h2>
    <p class="muted">Effectif au-dessus du seuil de 5e catégorie. Exercice ${state.classe.step + 1} / ${total}</p>
    <article class="panel"><p>Effectif retenu : ${item.effectif} personnes.</p></article>
    <div class="row">${["1re", "2e", "3e", "4e"].map((t) => `<button type="button" class="ghost" data-cat="${t}">${t}</button>`).join("")}</div>
    <p id="classOut" class="muted"></p>
  `;
}

function renderSprinkler() {
  view.innerHTML = `
    ${backAteliers()}
    <h2>Poste sprinkleur, lecture de principe</h2>
    <p class="muted">Repérez l’état du poste. Une vanne fermée ou une source indisponible doit être signalée. Ce schéma n’est pas une notice constructeur.</p>
    <div class="grid">
      <article class="card"><h3>Source A</h3><p id="srcA">Disponible</p><button type="button" class="ghost" data-sp="a">Basculer</button></article>
      <article class="card"><h3>Source B</h3><p id="srcB">Disponible</p><button type="button" class="ghost" data-sp="b">Basculer</button></article>
      <article class="card"><h3>Vanne de barrage</h3><p id="valve">Ouverte</p><button type="button" class="ghost" data-sp="v">Basculer</button></article>
      <article class="card"><h3>Pompe</h3><p id="pump">À l’arrêt, prête</p><button type="button" class="ghost" data-sp="p">Simuler un départ</button></article>
    </div>
    <p class="panel" id="spOut">Poste en configuration de veille.</p>
  `;
  const st = { a: true, b: true, v: true, p: false };
  view.querySelectorAll("[data-sp]").forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.sp;
      st[k] = !st[k];
      document.getElementById("srcA").textContent = st.a ? "Disponible" : "Indisponible";
      document.getElementById("srcB").textContent = st.b ? "Disponible" : "Indisponible";
      document.getElementById("valve").textContent = st.v ? "Ouverte" : "Fermée";
      document.getElementById("pump").textContent = st.p ? "En marche" : "À l’arrêt, prête";
      const alerts = [];
      if (!st.v) alerts.push("Vanne de barrage fermée : le réseau n’est plus alimenté.");
      if (!st.a && !st.b) alerts.push("Aucune source disponible.");
      if (st.p) alerts.push("Départ pompe : vérifier la cause avant tout réarmement.");
      document.getElementById("spOut").textContent = alerts.join(" ") || "Poste en configuration de veille.";
    };
  });
}

function renderPermis() {
  const items = [
    "Le lieu des travaux a été visité",
    "Les combustibles proches sont éloignés ou protégés",
    "Un moyen d’extinction adapté est sur place",
    "La surveillance pendant les travaux est désignée",
    "La surveillance après les travaux est prévue",
    "Le SSI ou la détection de la zone a été examiné",
  ];
  view.innerHTML = `
    ${backAteliers()}
    <h2>Permis de feu</h2>
    <p class="muted">Travaux de soudure prévus demain à 8 h dans un local technique. Cochez ce qui est réellement fait, puis validez.</p>
    ${items.map((item, i) => `<label class="row"><input type="checkbox" data-permis="${i}" /> ${esc(item)}</label>`).join("")}
    <button type="button" class="primary" id="checkPermis">Vérifier le permis</button>
    <p id="permisOut" class="muted"></p>
  `;
}

const CRISE_EVENTS = [
  { t: "Alarme feu · cuisine", good: 1, choices: ["Ignorer et attendre", "Faire lever le doute et garder le PC", "Quitter le PC sans consigne", "Réarmer tout de suite"] },
  { t: "Ascenseur bloqué avec une personne", good: 0, choices: ["Envoyer un agent formé et garder le suivi de l’alarme", "Oublier l’alarme cuisine", "Faire ouvrir la porte palière par le public", "Couper le SSI"] },
  { t: "Porte coupe-feu du hall calée, public présent", good: 2, choices: ["Attendre la fin de crise", "Demander au public de gérer", "Faire dégager la porte et noter l’heure", "Fermer le hall à clé"] },
  { t: "Arrivée des sapeurs-pompiers", good: 1, choices: ["Leur dire que tout est réglé", "Remettre plans, accès et point de situation", "Effacer la main courante", "Quitter le site"] },
];

function renderCrise() {
  if (!state.crise) state.crise = { i: 0, ok: 0, log: [], feedback: "" };
  const c = state.crise;
  if (c.feedback) {
    view.innerHTML = `
      ${backAteliers()}
      <h2>PC de crise</h2>
      <article class="panel"><p>${esc(c.feedback)}</p></article>
      <button type="button" class="primary" id="criseNext">${c.i >= CRISE_EVENTS.length ? "Voir le bilan" : "Incident suivant"}</button>
    `;
    return;
  }
  if (c.i >= CRISE_EVENTS.length) {
    view.innerHTML = `
      ${backAteliers()}
      <h2>PC de crise</h2>
      <p class="score">${c.ok} / ${CRISE_EVENTS.length} décisions attendues</p>
      <ul>${c.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <label for="criseMc">Main courante à remettre</label>
      <textarea id="criseMc" rows="5" placeholder="Heures, incidents, actions, point remis aux secours."></textarea>
      <button type="button" class="primary" id="saveCrise">Enregistrer</button>
      <button type="button" class="ghost" id="resetCrise">Recommencer</button>
      <p id="criseOut" class="muted"></p>
    `;
    return;
  }
  const ev = CRISE_EVENTS[c.i];
  view.innerHTML = `
    ${backAteliers()}
    <h2>PC de crise · incident ${c.i + 1} / ${CRISE_EVENTS.length}</h2>
    <p class="muted">SSI de catégorie A. Le contexte se dégrade. Choisissez la conduite.</p>
    <article class="panel"><h3>${esc(ev.t)}</h3></article>
    ${ev.choices.map((choice, i) => `<button type="button" class="choice" data-crise="${i}">${esc(choice)}</button>`).join("")}
  `;
}

function renderPeda() {
  if (!state.peda) state.peda = { phase: "prep", ends: null, topic: DATA.pedagogie[0] };
  const p = state.peda;
  const left = p.ends ? Math.max(0, Math.ceil((p.ends - Date.now()) / 1000)) : null;
  if (p.phase === "prep") {
    view.innerHTML = `
      ${backAteliers()}
      <h2>Séquence pédagogique</h2>
      <p class="muted">Comme à l’oral : 15 minutes pour préparer, puis 15 minutes pour animer. Le jury regarde d’abord la justesse technique.</p>
      <label for="topic">Sujet</label>
      <select id="topic">${DATA.pedagogie.map((t) => `<option ${t === p.topic ? "selected" : ""}>${esc(t)}</option>`).join("")}</select>
      <label for="goal">Objectif en une phrase</label>
      <input id="goal" />
      <label for="plan">Trois idées</label>
      <textarea id="plan" rows="4"></textarea>
      <label for="ask">Question de contrôle</label>
      <input id="ask" />
      <div class="row">
        <button type="button" class="primary" id="startPrep">Lancer les 15 minutes de préparation</button>
        <button type="button" class="ghost" id="startTalk">Passer à l’animation</button>
      </div>
      <p class="score">${left !== null ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Chronomètre arrêté"}</p>
    `;
    return;
  }
  view.innerHTML = `
    ${backAteliers()}
    <h2>Animation · ${esc(p.topic)}</h2>
    <p class="muted">Tenez 15 minutes. Annoncez l’objectif, développez trois idées, terminez par la question de contrôle.</p>
    <p class="score">${left !== null ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "15:00"}</p>
    <button type="button" class="primary" id="startTalk">Lancer les 15 minutes</button>
    <button type="button" class="ghost" id="resetPeda">Nouvelle séquence</button>
  `;
}

function renderNotice() {
  const n = DATA.notice;
  view.innerHTML = `
    ${backAteliers()}
    <h2>Notice technique · ${esc(n.title)}</h2>
    <p class="muted">Entraînement au format de l’écrit SSIAP 3. Durée d’examen : 2 h 30. Le sujet ci-dessous est fictif.</p>
    <article class="panel lesson"><p>${esc(n.texte)}</p></article>
    <label for="noticeText">Rédaction</label>
    <textarea id="noticeText" rows="10" placeholder="Présentation, classement, isolement, dégagements, risques, moyens de secours, conclusion."></textarea>
    <div class="row">
      <button type="button" class="primary" id="startNotice">Lancer 2 h 30</button>
      <button type="button" class="ghost" id="showNotice">Afficher les points attendus</button>
    </div>
    <p class="score" id="noticeClock"></p>
    <div id="noticeOut"></div>
  `;
}

function renderCommission() {
  const items = [
    "Registre de sécurité à jour",
    "Derniers rapports de vérification",
    "Plans et consignes accessibles",
    "Anomalies connues listées avec leur suite",
    "Organisation du service présentable",
    "Accès aux locaux techniques et au PC",
  ];
  view.innerHTML = `
    ${backAteliers()}
    <h2>Préparation d’une commission</h2>
    <p class="muted">Cochez ce qui est prêt. Ce qui manque devient la liste de travail avant la visite.</p>
    ${items.map((item, i) => `<label class="row"><input type="checkbox" data-com="${i}" /> ${esc(item)}</label>`).join("")}
    <button type="button" class="primary" id="checkCom">Établir la liste</button>
    <p id="comOut" class="muted"></p>
  `;
}

function renderTrainer() {
  const L = DATA.levels[state.level];
  const questions = pool(state.level);
  view.innerHTML = `
    <div class="row">${levelButtons()}</div>
    <h2>Mode formateur</h2>
    <p class="muted">Projetez une séquence ou une question. Le groupe répond avant la correction. Pas de compte stagiaire.</p>
    <label for="lessonPick">Séquence</label>
    <select id="lessonPick">${L.lessons.map((lesson) => `<option value="${esc(lesson.id)}">${esc(lesson.title)}</option>`).join("")}</select>
    <div class="row"><button type="button" class="primary" id="showLesson">Projeter la séquence</button></div>
    <label for="pick">Question</label>
    <select id="pick">${questions.map((q, i) => `<option value="${i}">${esc(q.theme)} · ${esc(q.q)}</option>`).join("")}</select>
    <div class="row">
      <button type="button" class="primary" id="showQ">Afficher la question</button>
      <button type="button" class="ghost" id="showA">Révéler la réponse</button>
    </div>
    <article class="panel stage" id="stage"><p class="muted">Choisissez une séquence ou une question.</p></article>
  `;
  const stage = document.getElementById("stage");
  document.getElementById("showLesson").onclick = () => {
    const lesson = L.lessons.find((item) => item.id === document.getElementById("lessonPick").value);
    stage.innerHTML = `<p class="kicker">${esc(lesson.part)}</p><h3>${esc(lesson.title)}</h3><ul>${lesson.teach.map((p) => `<li>${esc(p)}</li>`).join("")}</ul><h3>Questions</h3><ul>${lesson.oral.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`;
  };
  document.getElementById("showQ").onclick = () => {
    const q = questions[Number(document.getElementById("pick").value)];
    stage.innerHTML = `<h3>${esc(q.q)}</h3>${q.choices.map((c) => `<p>${esc(c)}</p>`).join("")}`;
  };
  document.getElementById("showA").onclick = () => {
    const q = questions[Number(document.getElementById("pick").value)];
    stage.innerHTML = `<h3>${esc(q.q)}</h3><p><strong>${esc(q.choices[q.a])}</strong></p><p class="muted">${esc(q.why)}</p>`;
  };
}

function renderSheets() {
  view.innerHTML = `
    <div class="row"><button type="button" class="ghost" id="printView">Imprimer les fiches</button></div>
    <h2>Fiches de séance</h2>
    <div class="grid">
      <article class="card"><h3>Appel des secours</h3><p>Adresse, accès, nature du sinistre, personnes concernées, risques particuliers, point d’accueil. Rester en ligne.</p></article>
      <article class="card"><h3>Ronde</h3><p>Dégagements, issues, moyens de secours, portes, travaux, locaux à risques, compte rendu au PC.</p></article>
      <article class="card"><h3>Main courante</h3><p>Heure, lieu, fait, action, suite donnée. Pas d’opinion inutile.</p></article>
      <article class="card"><h3>Alarme SSI</h3><p>Lire la zone, acquitter, lever le doute, appliquer la consigne, réarmer, écrire.</p></article>
      <article class="card"><h3>Seuils d’examen</h3><p>SSIAP 1 : 30 questions, 30 min, ronde 15 min. SSIAP 2 : 40 questions, 40 min, oral 15 min, PC 20 min. SSIAP 3 : 40 questions, notice 2 h 30, oral 15 min. Écrit sous 12/20 : pas de validation dans les conditions du référentiel.</p></article>
      <article class="card"><h3>Catégories SSI</h3><p>A : détection automatique et mise en sécurité centralisée. B : déclencheurs manuels et CMSI. E : alarme la plus simple.</p></article>
    </div>
    <h3>Glossaire</h3>
    <ul>${DATA.glossary.map(([k, v]) => `<li><strong>${esc(k)}</strong> · ${esc(v)}</li>`).join("")}</ul>
  `;
}

function later(fn) {
  setTimeout(fn, 700);
}

document.body.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    state.tab = tab.dataset.tab;
    state.lesson = null;
    if (state.tab !== "ateliers") state.atelier = null;
    if (state.tab !== "qcm" && state.tab !== "examen") state.quiz = null;
    render();
    return;
  }
  const level = event.target.closest("[data-level]");
  if (level) {
    state.level = Number(level.dataset.level);
    state.quiz = null;
    state.lesson = null;
    state.theme = "Tous";
    render();
    return;
  }
  const open = event.target.closest("[data-open]");
  if (open) {
    state.level = Number(open.dataset.open);
    state.tab = "cours";
    state.lesson = null;
    render();
    return;
  }
  const lesson = event.target.closest("[data-lesson]");
  if (lesson) {
    state.lesson = lesson.dataset.lesson;
    render();
    return;
  }
  if (event.target.id === "backLessons") {
    state.lesson = null;
    render();
    return;
  }
  const atelier = event.target.closest("[data-atelier]");
  if (atelier) {
    state.atelier = atelier.dataset.atelier;
    render();
    return;
  }
  if (event.target.id === "backAteliers") {
    state.atelier = null;
    render();
    return;
  }
  if (event.target.id === "printView") {
    window.print();
    return;
  }
  if (event.target.id === "startQuiz") {
    const theme = document.getElementById("theme");
    if (theme) state.theme = theme.value;
    startQuiz(state.tab === "examen");
    render();
    return;
  }
  if (event.target.id === "again") {
    state.quiz = null;
    render();
    return;
  }
  const choice = event.target.closest("[data-choice]");
  if (choice && state.quiz && !state.quiz.lock) {
    const quiz = state.quiz;
    const item = quiz.items[quiz.index];
    const picked = Number(choice.dataset.choice);
    const ok = picked === item.a;
    quiz.answers.push({ q: item.q, ok, why: item.why });
    if (!quiz.exam) {
      quiz.lock = true;
      choice.classList.add(ok ? "ok" : "bad");
      document.getElementById("why").textContent = item.why;
      later(() => { quiz.lock = false; quiz.index += 1; render(); });
    } else {
      quiz.index += 1;
      render();
    }
    return;
  }
  if (event.target.closest("[data-zone]") && state.ssi) {
    const z = state.ssi.zones[Number(event.target.closest("[data-zone]").dataset.zone)];
    z.alarm = true;
    state.ssi.ack = false;
    state.ssi.doubt = null;
    state.ssi.log.unshift(`Alarme feu · ${z.name}`);
    render();
    return;
  }
  if (event.target.id === "fault" && state.ssi) {
    state.ssi.zones[2].fault = true;
    state.ssi.log.unshift("Dérangement · Archives N2");
    render();
    return;
  }
  if (event.target.id === "ack" && state.ssi) {
    state.ssi.ack = true;
    state.ssi.log.unshift("Acquittement du signal sonore");
    render();
    return;
  }
  if (event.target.id === "doubtYes" && state.ssi) {
    state.ssi.doubt = "oui";
    state.ssi.log.unshift("Levée de doute : feu confirmé");
    render();
    return;
  }
  if (event.target.id === "doubtNo" && state.ssi) {
    state.ssi.doubt = "non";
    state.ssi.log.unshift("Levée de doute : alarme infirmée");
    render();
    return;
  }
  if (event.target.id === "secure" && state.ssi) {
    if (state.ssi.doubt !== "oui") state.ssi.log.unshift("Mise en sécurité refusée : feu non confirmé");
    else {
      state.ssi.secured = true;
      state.ssi.log.unshift("Mise en sécurité commandée");
    }
    render();
    return;
  }
  if (event.target.id === "resetSsi") {
    if (state.ssi && state.ssi.zones.some((z) => z.alarm) && !state.ssi.doubt) {
      state.ssi.log.unshift("Réarmement refusé : levée de doute non faite");
      render();
      return;
    }
    state.ssi = null;
    render();
    return;
  }
  if (event.target.id === "saveRound" && state.round) {
    const boxes = [...document.querySelectorAll("[data-round]")];
    let good = 0;
    state.round.spots.forEach((spot, i) => {
      const checked = boxes[i].checked;
      state.round.found[i] = checked;
      if (checked === spot.anomaly) good += 1;
    });
    const text = document.getElementById("mc").value.trim();
    state.round.note = text;
    const expected = state.round.spots.length;
    if (text.length < 20) {
      document.getElementById("roundOut").textContent = "La main courante est trop courte : indiquez l’heure, le lieu, l’anomalie et l’action.";
      return;
    }
    document.getElementById("roundOut").textContent = `${good} point(s) jugés correctement sur ${expected}. Passage au sinistre.`;
    saveProgress({ label: "Ronde", score: `${good}/${expected}` });
    state.round.phase = "sinistre";
    later(() => render());
    return;
  }
  if (event.target.id === "newRound") {
    newRound();
    render();
    return;
  }
  if (event.target.id === "fireDone") {
    const checked = [...document.querySelectorAll("[data-fire]")].map((el) => el.checked);
    const ok = checked[0] && checked[1] && !checked[2] && checked[3] && checked[4];
    document.getElementById("fireOut").textContent = ok
      ? "Conduite cohérente : personnes éloignées, alerte donnée, porte chaude laissée fermée, compte rendu écrit."
      : "À revoir : éloigner les personnes, alerter, ne pas ouvrir une porte chaude, rendre compte et écrire.";
    saveProgress({ label: "Sinistre de ronde", score: ok ? "Conduite cohérente" : "À revoir" });
    return;
  }
  if (event.target.id === "checkAlert") {
    const fields = [...document.querySelectorAll("[data-alert]")].map((el) => el.value.trim());
    const missing = fields.filter((v) => v.length < 3).length;
    document.getElementById("alertOut").textContent = missing
      ? `${missing} rubrique(s) trop courte(s). Le message doit pouvoir être compris sans relance.`
      : "Message complet dans sa structure. Relisez l’adresse et l’accès à voix haute.";
    return;
  }
  const ext = event.target.closest("[data-ext]");
  if (ext && state.extinct) {
    const item = DATA.extincteurs[state.extinct.i];
    const ok = ext.dataset.ext === item.bon;
    if (ok) state.extinct.ok += 1;
    document.getElementById("extOut").textContent = `${ok ? "Juste" : "À revoir"} · ${item.why}`;
    later(() => { state.extinct.i += 1; render(); });
    return;
  }
  if (event.target.id === "resetExt") {
    state.extinct = { i: 0, ok: 0 };
    render();
    return;
  }
  const typeBtn = event.target.closest("[data-type]");
  if (typeBtn && state.classe) {
    const item = DATA.classements[state.classe.step];
    const ok = typeBtn.dataset.type === item.type;
    if (ok) state.classe.ok += 1;
    document.getElementById("classOut").textContent = `${ok ? "Juste" : "À revoir"} · ${item.why}`;
    later(() => { state.classe.step += 1; render(); });
    return;
  }
  const catBtn = event.target.closest("[data-cat]");
  if (catBtn && state.classe) {
    const item = DATA.categories[state.classe.step - DATA.classements.length];
    const ok = catBtn.dataset.cat === item.cat;
    if (ok) state.classe.ok += 1;
    document.getElementById("classOut").textContent = `${ok ? "Juste" : "À revoir"} · ${item.why}`;
    later(() => { state.classe.step += 1; render(); });
    return;
  }
  if (event.target.id === "resetClass") {
    state.classe = { step: 0, ok: 0 };
    render();
    return;
  }
  if (event.target.id === "checkPermis") {
    const n = [...document.querySelectorAll("[data-permis]")].filter((el) => el.checked).length;
    document.getElementById("permisOut").textContent = n === 6
      ? "Permis complet sur ces six points. La ronde après travaux reste à tenir."
      : `${n} point(s) cochés sur 6. Un permis incomplet ne doit pas partir.`;
    return;
  }
  const crise = event.target.closest("[data-crise]");
  if (crise && state.crise) {
    const ev = CRISE_EVENTS[state.crise.i];
    const ok = Number(crise.dataset.crise) === ev.good;
    if (ok) state.crise.ok += 1;
    state.crise.log.unshift(`${ev.t} · ${ok ? "conduite attendue" : "à revoir"}`);
    state.crise.feedback = ok
      ? `Conduite attendue. ${ev.choices[ev.good]}.`
      : `À revoir. Conduite attendue : ${ev.choices[ev.good]}.`;
    state.crise.i += 1;
    render();
    return;
  }
  if (event.target.id === "criseNext" && state.crise) {
    state.crise.feedback = "";
    render();
    return;
  }
  if (event.target.id === "saveCrise") {
    const text = document.getElementById("criseMc").value.trim();
    document.getElementById("criseOut").textContent = text.length < 30
      ? "La main courante est trop courte pour être remise."
      : "Main courante enregistrée pour la séance.";
    if (text.length >= 30) saveProgress({ label: "PC de crise", score: `${state.crise.ok}/${CRISE_EVENTS.length}` });
    return;
  }
  if (event.target.id === "resetCrise") {
    state.crise = null;
    render();
    return;
  }
  if (event.target.id === "startPrep") {
    state.peda.topic = document.getElementById("topic").value;
    state.peda.phase = "prep";
    state.peda.ends = Date.now() + 15 * 60 * 1000;
    render();
    return;
  }
  if (event.target.id === "startTalk") {
    if (document.getElementById("topic")) state.peda.topic = document.getElementById("topic").value;
    state.peda.phase = "talk";
    state.peda.ends = Date.now() + 15 * 60 * 1000;
    render();
    return;
  }
  if (event.target.id === "resetPeda") {
    state.peda = null;
    render();
    return;
  }
  if (event.target.id === "startNotice") {
    state.noticeEnds = Date.now() + 150 * 60 * 1000;
    return;
  }
  if (event.target.id === "showNotice") {
    document.getElementById("noticeOut").innerHTML = `<article class="panel"><h3>Points attendus</h3><ul>${DATA.notice.attendus.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></article>`;
    return;
  }
  if (event.target.id === "checkCom") {
    const missing = [...document.querySelectorAll("[data-com]")].filter((el) => !el.checked).length;
    document.getElementById("comOut").textContent = missing
      ? `${missing} point(s) encore ouverts avant la visite.`
      : "Les six points sont prêts. La visite se juge aussi sur l’état réel du site.";
  }
});

document.body.addEventListener("change", (event) => {
  if (event.target.id === "theme") state.theme = event.target.value;
});

render();
setInterval(() => {
  if (state.tab === "examen" && state.quiz && state.quiz.ends && !state.quiz.saved) {
    const active = document.activeElement;
    if (!active || active.tagName !== "BUTTON" || !active.dataset.choice) render();
    else if (Date.now() > state.quiz.ends) render();
  }
  if (state.atelier === "peda" && state.peda && state.peda.ends) {
    const clock = view.querySelector(".score");
    if (clock) {
      const left = Math.max(0, Math.ceil((state.peda.ends - Date.now()) / 1000));
      clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    }
  }
  if (state.atelier === "notice" && state.noticeEnds) {
    const clock = document.getElementById("noticeClock");
    if (clock) {
      const left = Math.max(0, Math.ceil((state.noticeEnds - Date.now()) / 1000));
      const h = Math.floor(left / 3600);
      const m = Math.floor((left % 3600) / 60);
      const s = left % 60;
      clock.textContent = `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
  }
}, 1000);
