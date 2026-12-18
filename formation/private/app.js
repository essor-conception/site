const DATA = window.ESSOR;
const view = document.getElementById("view");
const tabs = document.getElementById("tabs");
const state = {
  tab: "accueil",
  level: 1,
  quiz: null,
  ssi: null,
};

const TAB_LIST = [
  ["accueil", "Accueil"],
  ["cours", "Cours"],
  ["qcm", "QCM"],
  ["examen", "Examen blanc"],
  ["ssi", "Simulateur SSI"],
  ["ronde", "Ronde"],
  ["sprinkleur", "Sprinkleur"],
  ["formateur", "Mode formateur"],
  ["fiches", "Fiches"],
];

function saveProgress(entry) {
  const all = JSON.parse(localStorage.getItem("essor-progress") || "[]");
  all.unshift({ ...entry, at: new Date().toISOString() });
  localStorage.setItem("essor-progress", JSON.stringify(all.slice(0, 30)));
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
    ssi: renderSsi,
    ronde: renderRound,
    sprinkleur: renderSprinkler,
    formateur: renderTrainer,
    fiches: renderSheets,
  }[state.tab];
  draw();
}

function renderHome() {
  const hist = progress();
  view.innerHTML = `
    <p class="muted">Supports de cours alignés sur les parties du référentiel SSIAP, QCM d’entraînement, examens blancs aux formats de l’épreuve écrite, et simulateurs pour le poste de sécurité. Ce n’est pas l’examen officiel.</p>
    <div class="row">${levelButtons()}</div>
    <div class="grid">
      ${[1, 2, 3].map((n) => {
        const L = DATA.levels[n];
        return `<article class="card"><h2>${L.title}</h2><p>${L.role}</p><p class="muted">${L.hours} · ${L.exam}</p><button type="button" class="primary" data-open="${n}">Ouvrir le parcours</button></article>`;
      }).join("")}
    </div>
    <h2>Derniers résultats</h2>
    ${hist.length ? `<ul>${hist.map((h) => `<li>${h.label} · ${h.score}</li>`).join("")}</ul>` : `<p class="muted">Aucun résultat pour cette session de navigateur.</p>`}
  `;
}

function renderCourses() {
  const L = DATA.levels[state.level];
  view.innerHTML = `
    <div class="row">${levelButtons()}</div>
    <h2>${L.title} · ${L.role}</h2>
    <p class="muted">${L.exam}</p>
    ${L.lessons.map((lesson) => `
      <article class="panel lesson">
        <h3>${lesson.title}</h3>
        <ul>${lesson.points.map((p) => `<li>${p}</li>`).join("")}</ul>
      </article>
    `).join("")}
  `;
}

function pool(level) {
  return DATA.questions.filter((q) => q.level === level);
}

function startQuiz(exam) {
  const all = pool(state.level);
  const count = exam ? all.length : Math.min(10, all.length);
  const picked = [...all].sort(() => Math.random() - 0.5);
  state.quiz = {
    exam,
    items: picked.slice(0, count),
    index: 0,
    answers: [],
    ends: exam ? Date.now() + (state.level === 1 ? 30 : 40) * 60 * 1000 : null,
  };
}

function renderQuiz(exam) {
  if (!state.quiz || state.quiz.exam !== exam) {
    view.innerHTML = `
      <div class="row">${levelButtons()}</div>
      <h2>${exam ? "Examen blanc" : "QCM d’entraînement"} · SSIAP ${state.level}</h2>
      <p class="muted">${exam ? `Série chronométrée sur toute la banque du niveau. L’épreuve officielle : ${DATA.levels[state.level].exam}` : "10 questions, correction immédiate, puis reprise des erreurs."} Les questions sont un support de cours Essor Conception, pas la banque d’un examen.</p>
      <button type="button" class="primary" id="startQuiz">Commencer</button>
    `;
    return;
  }
  const quiz = state.quiz;
  if (quiz.index >= quiz.items.length || (quiz.ends && Date.now() > quiz.ends)) {
    const good = quiz.answers.filter((x) => x.ok).length;
    const note = Math.round((good / quiz.items.length) * 20);
    saveProgress({ label: `${exam ? "Examen" : "QCM"} SSIAP ${state.level}`, score: `${good}/${quiz.items.length} · ${note}/20` });
    view.innerHTML = `
      <h2>Résultat</h2>
      <p class="score">${good} / ${quiz.items.length} · ${note}/20</p>
      <p class="muted">${note < 12 ? "Sous le seuil de 12/20 retenu pour l’épreuve écrite." : "Au niveau du seuil de 12/20 de l’épreuve écrite."}</p>
      <div>${quiz.answers.map((item, i) => `<article class="panel"><strong>${i + 1}. ${item.q}</strong><p>${item.ok ? "Juste" : "À revoir"} · ${item.why}</p></article>`).join("")}</div>
      <button type="button" class="primary" id="again">Recommencer</button>
    `;
    state.quiz = null;
    return;
  }
  const item = quiz.items[quiz.index];
  const left = quiz.ends ? Math.max(0, Math.ceil((quiz.ends - Date.now()) / 1000)) : null;
  view.innerHTML = `
    <p class="muted">Question ${quiz.index + 1} / ${quiz.items.length}${left !== null ? ` · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : ""}</p>
    <h2>${item.q}</h2>
    ${item.choices.map((c, i) => `<button type="button" class="choice" data-choice="${i}">${c}</button>`).join("")}
    <p class="muted" id="why"></p>
  `;
}

function renderSsi() {
  if (!state.ssi) {
    state.ssi = {
      zones: [
        { name: "Hall RDC", alarm: false, fault: false },
        { name: "Bureaux N1", alarm: false, fault: false },
        { name: "Archives N2", alarm: false, fault: false },
        { name: "Parking", alarm: false, fault: false },
      ],
      ack: false,
      doubt: false,
      secured: false,
      log: ["Tableau en veille. Aucune alarme."],
    };
  }
  const s = state.ssi;
  const alarm = s.zones.some((z) => z.alarm);
  view.innerHTML = `
    <h2>Simulateur de tableau SSI</h2>
    <p class="muted">Scénario pédagogique. Déclenchez une zone, acquittez, faites la levée de doute, puis la mise en sécurité.</p>
    <div class="ssi">
      <div>
        <div class="zones">
          ${s.zones.map((z, i) => `<button type="button" class="zone ${z.alarm ? "alarm" : ""} ${z.fault ? "fault" : ""}" data-zone="${i}"><strong>${z.name}</strong><br>${z.alarm ? "Alarme feu" : z.fault ? "Dérangement" : "Normal"}</button>`).join("")}
        </div>
        <div class="row">
          <button type="button" class="ghost" id="fault">Simuler un dérangement archives</button>
          <button type="button" class="primary" id="ack">Acquitter</button>
          <button type="button" class="ghost" id="doubt">Levée de doute confirmée</button>
          <button type="button" class="ghost" id="secure">Mise en sécurité</button>
          <button type="button" class="ghost" id="resetSsi">Réarmer</button>
        </div>
      </div>
      <aside class="panel">
        <p><span class="lamp ${alarm ? "on" : ""}"></span>Alarme feu</p>
        <p><span class="lamp ${s.zones.some((z) => z.fault) ? "warn" : ""}"></span>Dérangement</p>
        <p><span class="lamp ${s.secured ? "on" : ""}"></span>Mise en sécurité</p>
        <p>${s.ack ? "Signal sonore acquitté." : "Signal sonore actif dès la première alarme."}</p>
        <div class="log">${s.log.map((l) => `<p>${l}</p>`).join("")}</div>
      </aside>
    </div>
  `;
}

function renderRound() {
  view.innerHTML = `
    <h2>Ronde et main courante</h2>
    <p class="muted">Cochez les anomalies trouvées, puis rédigez la main courante comme à l’épreuve pratique du SSIAP 1.</p>
    <div class="panel">
      ${["Issue de secours du hall encombrée", "Extincteur absent au niveau 1", "Porte coupe-feu calée", "Éclairage de sécurité en défaut", "Local technique fermé et dégagé"].map((item, i) => `
        <label class="row"><input type="checkbox" data-round="${i}" ${i === 4 ? "" : ""}/> ${item}</label>
      `).join("")}
    </div>
    <label for="mc">Main courante</label>
    <textarea id="mc" rows="6" placeholder="Heure, lieu, anomalie, action, information du PC."></textarea>
    <div class="row"><button type="button" class="primary" id="saveRound">Enregistrer la ronde</button></div>
    <p id="roundOut" class="muted"></p>
  `;
}

function renderSprinkler() {
  view.innerHTML = `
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

function renderTrainer() {
  const questions = pool(state.level);
  view.innerHTML = `
    <div class="row">${levelButtons()}</div>
    <h2>Mode formateur</h2>
    <p class="muted">Projetez une question, laissez le groupe répondre, puis affichez la correction. Utile en salle, sans compte stagiaire.</p>
    <label for="pick">Question</label>
    <select id="pick">${questions.map((q, i) => `<option value="${i}">${q.theme} · ${q.q}</option>`).join("")}</select>
    <div class="row">
      <button type="button" class="primary" id="showQ">Afficher</button>
      <button type="button" class="ghost" id="showA">Révéler la réponse</button>
    </div>
    <article class="panel" id="stage"><p class="muted">Choisissez une question.</p></article>
  `;
  const stage = document.getElementById("stage");
  document.getElementById("showQ").onclick = () => {
    const q = questions[Number(document.getElementById("pick").value)];
    stage.innerHTML = `<h3>${q.q}</h3>${q.choices.map((c) => `<p>${c}</p>`).join("")}`;
  };
  document.getElementById("showA").onclick = () => {
    const q = questions[Number(document.getElementById("pick").value)];
    stage.innerHTML = `<h3>${q.q}</h3><p><strong>${q.choices[q.a]}</strong></p><p class="muted">${q.why}</p>`;
  };
}

function renderSheets() {
  view.innerHTML = `
    <h2>Fiches et glossaire</h2>
    <div class="grid">
      <article class="card"><h3>Appel des secours</h3><p>Adresse, accès, nature du sinistre, personnes concernées, risques particuliers, point d’accueil.</p></article>
      <article class="card"><h3>Ronde</h3><p>Dégagements, issues, moyens de secours, portes, travaux, locaux à risques, compte rendu au PC.</p></article>
      <article class="card"><h3>Seuils d’examen</h3><p>SSIAP 1 : 30 questions, 30 min. SSIAP 2 et 3 : 40 questions, 40 min. Écrit sous 12/20 : pas de validation dans les conditions rappelées par le référentiel.</p></article>
    </div>
    <h3>Glossaire</h3>
    <ul>${DATA.glossary.map(([k, v]) => `<li><strong>${k}</strong> · ${v}</li>`).join("")}</ul>
  `;
}

document.body.addEventListener("click", (event) => {
  const tab = event.target.closest("[data-tab]");
  if (tab) {
    state.tab = tab.dataset.tab;
    if (state.tab !== "qcm" && state.tab !== "examen") state.quiz = null;
    render();
    return;
  }
  const level = event.target.closest("[data-level]");
  if (level) {
    state.level = Number(level.dataset.level);
    state.quiz = null;
    render();
    return;
  }
  const open = event.target.closest("[data-open]");
  if (open) {
    state.level = Number(open.dataset.open);
    state.tab = "cours";
    render();
    return;
  }
  if (event.target.id === "startQuiz") {
    startQuiz(state.tab === "examen");
    render();
    return;
  }
  if (event.target.id === "again") {
    render();
    return;
  }
  const choice = event.target.closest("[data-choice]");
  if (choice && state.quiz) {
    const quiz = state.quiz;
    const item = quiz.items[quiz.index];
    const picked = Number(choice.dataset.choice);
    const ok = picked === item.a;
    quiz.answers.push({ q: item.q, ok, why: item.why });
    if (!quiz.exam) {
      choice.classList.add(ok ? "ok" : "bad");
      document.getElementById("why").textContent = item.why;
      setTimeout(() => { quiz.index += 1; render(); }, 900);
    } else {
      quiz.index += 1;
      render();
    }
  }
  if (event.target.closest("[data-zone]") && state.ssi) {
    const z = state.ssi.zones[Number(event.target.closest("[data-zone]").dataset.zone)];
    z.alarm = true;
    state.ssi.ack = false;
    state.ssi.log.unshift(`Alarme feu · ${z.name}`);
    render();
  }
  if (event.target.id === "fault" && state.ssi) {
    state.ssi.zones[2].fault = true;
    state.ssi.log.unshift("Dérangement · Archives N2");
    render();
  }
  if (event.target.id === "ack" && state.ssi) {
    state.ssi.ack = true;
    state.ssi.log.unshift("Acquittement du signal sonore");
    render();
  }
  if (event.target.id === "doubt" && state.ssi) {
    state.ssi.doubt = true;
    state.ssi.log.unshift("Levée de doute : feu confirmé");
    render();
  }
  if (event.target.id === "secure" && state.ssi) {
    if (!state.ssi.doubt) {
      state.ssi.log.unshift("Mise en sécurité refusée : levée de doute non faite");
    } else {
      state.ssi.secured = true;
      state.ssi.log.unshift("Mise en sécurité commandée");
    }
    render();
  }
  if (event.target.id === "resetSsi") {
    state.ssi = null;
    render();
  }
  if (event.target.id === "saveRound") {
    const checked = [...document.querySelectorAll("[data-round]")].filter((el) => el.checked).length;
    const text = document.getElementById("mc").value.trim();
    const expected = 4;
    document.getElementById("roundOut").textContent = text.length < 20
      ? "La main courante est trop courte : indiquez l’heure, le lieu, l’anomalie et l’action."
      : `${checked} point(s) coché(s) sur ${expected} anomalies attendues. Main courante enregistrée pour la séance.`;
    saveProgress({ label: "Ronde", score: `${checked}/${expected} anomalies` });
  }
});

render();
if (state.tab === "examen") {
  setInterval(() => {
    if (state.tab === "examen" && state.quiz && state.quiz.ends) render();
  }, 1000);
}
