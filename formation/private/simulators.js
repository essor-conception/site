(function () {
  const specimens = [
    { id: "voile", name: "Voile béton armé, 10 cm", note: "Porteur. Les trois critères tiennent longtemps dans ce modèle.", r: 95, e: 120, i: 70 },
    { id: "banche15", name: "Béton banché, 15 cm", note: "Non porteur ici. L’isolation arrive avant l’étanchéité.", r: 999, e: 110, i: 55 },
    { id: "banche30", name: "Béton banché, 30 cm", note: "Masse plus forte : l’isolation tient plus longtemps.", r: 999, e: 140, i: 100 },
    { id: "brique", name: "Brique pleine, 20 cm, enduite", note: "Maçonnerie. Le modèle fait céder l’isolation avant la stabilité.", r: 80, e: 90, i: 48 },
    { id: "parpaing", name: "Bloc béton creux, 20 cm", note: "Paroi creuse. Les critères tombent plus tôt.", r: 45, e: 40, i: 28 },
    { id: "porte", name: "Porte non coupe-feu", note: "Ni étanchéité ni isolation dès le début de l’essai.", r: 12, e: 6, i: 4 },
  ];

  function poste() {
    if (!state.poste) {
      state.poste = { stop: true, test: false, drain: false, bell: false, muted: false, step: 0, found: "", note: "" };
    }
    return state.poste;
  }

  function pressures(p) {
    const amont = 7.2;
    let aval = p.stop ? 6.4 : 0.3;
    if (p.stop && p.test) aval = 2.1;
    if (p.drain && p.stop) aval = Math.min(aval, 1.4);
    const flow = p.stop && (p.test || p.drain);
    const status = !p.stop ? "Vanne d’arrêt fermée · réseau hors service" : (p.test || p.drain) ? "Essai en cours" : "Réseau armé";
    return { amont, aval, flow, armed: p.stop && !p.test && !p.drain, status };
  }

  function needle(bar) {
    const clamped = Math.max(0, Math.min(16, bar));
    return -120 + (clamped / 16) * 240;
  }

  function gauge(cx, cy, bar, label) {
    const rot = needle(bar);
    return `
      <g transform="translate(${cx} ${cy})">
        <circle r="46" fill="#f7f1e4" stroke="#8a8172" stroke-width="3"/>
        <circle r="40" fill="#fffdf8" stroke="#d6cbb8"/>
        ${[0, 4, 8, 12, 16].map((n) => {
          const a = (-120 + (n / 16) * 240) * Math.PI / 180;
          const x1 = Math.sin(a) * 32;
          const y1 = -Math.cos(a) * 32;
          const x2 = Math.sin(a) * 38;
          const y2 = -Math.cos(a) * 38;
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#444" /><text x="${Math.sin(a) * 24}" y="${-Math.cos(a) * 24 + 3}" text-anchor="middle" font-size="8" fill="#333">${n}</text>`;
        }).join("")}
        <line class="needle" x1="0" y1="8" x2="0" y2="-30" stroke="#b42318" stroke-width="2.5" transform="rotate(${rot})"/>
        <circle r="4" fill="#333"/>
        <text y="64" text-anchor="middle" font-size="14" fill="#f3f4f6">${label} · ${bar.toFixed(1)} bar</text>
      </g>`;
  }

  function wheel(x, y, open, key, title) {
    const angle = open ? 0 : 90;
    return `
      <g class="organ ${state.poste.found === key ? "found" : ""}" data-poste="${key}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${title}">
        <circle r="28" fill="#9f1d1d" stroke="#f0d7a2" stroke-width="3"/>
        <g class="wheel" transform="rotate(${angle})">
          <circle r="20" fill="none" stroke="#f6e7c1" stroke-width="4"/>
          <line x1="-18" y1="0" x2="18" y2="0" stroke="#f6e7c1" stroke-width="4"/>
          <line x1="0" y1="-18" x2="0" y2="18" stroke="#f6e7c1" stroke-width="4"/>
        </g>
        <text y="48" text-anchor="middle" font-size="14" fill="#f3f4f6">${title}</text>
        <text y="66" text-anchor="middle" font-size="13" fill="#e4d3b0">${open ? "Ouverte" : "Fermée"}</text>
      </g>`;
  }

  window.EssorPoste = {
    html() {
      const p = poste();
      const pr = pressures(p);
      p.bell = pr.flow;
      const steps = [
        ["stop", "Repérez la vanne d’arrêt. Ouverte, le réseau est en eau."],
        ["aval", "Lisez le manomètre aval. En veille, il doit rester dans la zone de service."],
        ["test", "Ouvrez la vanne d’essai. Le débit doit faire chuter la pression et lancer la cloche."],
        ["bell", "Coupez le son. La cloche s’arrête, la protection reste en service tant que l’essai continue."],
        ["stop", "Refermez l’essai, vérifiez le retour en veille, puis refermez la vanne d’arrêt et constatez que le réseau est hors service."],
      ];
      const step = steps[Math.min(p.step, steps.length - 1)];
      return `
        ${backAteliers()}
        <h2>Poste sous eau</h2>
        <p class="muted">Schéma pédagogique Essor. Les volants tournent, les aiguilles suivent la pression, la cloche part dès qu’un débit d’essai apparaît. Ce n’est pas une notice constructeur.</p>
        <p class="muted scroll-hint">Sur petit écran, faites défiler le schéma horizontalement.</p>
        <div class="bench">
          <div class="poste-scroll"><svg class="poste-svg" viewBox="0 0 860 480" role="img" aria-label="Poste de contrôle sous eau">
            <rect width="860" height="480" fill="#1c1915"/>
            <path d="M70 360 H250" stroke="#b42318" stroke-width="16" fill="none"/>
            <path d="M310 360 H520" stroke="#b42318" stroke-width="16" fill="none"/>
            <path d="M280 330 V120 H700" stroke="#b42318" stroke-width="16" fill="none"/>
            <path d="M520 360 H760" stroke="#b42318" stroke-width="16" fill="none"/>
            <path d="M610 120 V200" stroke="#b42318" stroke-width="12" fill="none"/>
            ${pr.flow ? `<path class="flow" d="M70 360 H760" stroke="#f6d28a" stroke-width="4" fill="none"/>` : ""}
            <text x="70" y="400" fill="#e4d3b0" font-size="12">Arrivée d’eau</text>
            ${wheel(280, 360, p.stop, "stop", "Vanne d’arrêt")}
            <g data-poste="clapet" class="organ ${p.found === "clapet" ? "found" : ""}">
              <rect x="500" y="300" width="70" height="70" rx="8" fill="#7f1d1d" stroke="#f0d7a2"/>
              <text x="535" y="340" text-anchor="middle" fill="#fff" font-size="14">Clapet</text>
            </g>
            ${wheel(610, 230, p.test, "test", "Vanne d’essai")}
            ${wheel(760, 360, p.drain, "drain", "Vanne de vidange")}
            <g data-poste="amont" class="organ ${p.found === "amont" ? "found" : ""}">${gauge(150, 150, pr.amont, "Amont")}</g>
            <g data-poste="aval" class="organ ${p.found === "aval" ? "found" : ""}">${gauge(430, 150, pr.aval, "Aval")}</g>
            <g data-poste="bell" class="organ ${p.found === "bell" ? "found" : ""} ${p.bell && !p.muted ? "ringing" : ""}" transform="translate(760 90)">
              <circle r="26" fill="${p.bell && !p.muted ? "#f59e0b" : "#444"}" stroke="#f0d7a2"/>
              <text y="5" text-anchor="middle" font-size="13" fill="#111">Cloche</text>
              <text y="50" text-anchor="middle" font-size="13" fill="#f3f4f6">${p.bell ? (p.muted ? "Son coupé" : "En alarme") : "Au repos"}</text>
            </g>
            <text x="40" y="40" fill="#e4d3b0" font-size="16">${pr.status}</text>
          </svg></div>
          <aside class="panel">
            <p><strong>Consigne</strong></p>
            <p>${step[1]}</p>
            <p class="muted">Étape ${Math.min(p.step + 1, steps.length)} / ${steps.length}${p.found ? " · organe repéré" : ""}</p>
            <div class="row">
              <button type="button" class="ghost" data-find="${step[0]}">Désigner l’organe</button>
              <button type="button" class="primary" id="posteNext">Étape suivante</button>
              <button type="button" class="ghost" id="posteReset">Remettre en veille</button>
            </div>
            <p class="muted">Cliquez un volant pour l’ouvrir ou le fermer. Cliquez la cloche pour couper le son.</p>
            ${p.note ? `<p>${p.note}</p>` : ""}
          </aside>
        </div>`;
    },
    click(target) {
      const organ = target.closest("[data-poste]");
      const find = target.closest("[data-find]");
      const p = poste();
      if (find) {
        p.found = find.dataset.find;
        return true;
      }
      if (target.id === "posteNext") {
        p.step = Math.min(4, p.step + 1);
        p.found = "";
        return true;
      }
      if (target.id === "posteReset") {
        state.poste = null;
        return true;
      }
      if (!organ) return false;
      const key = organ.dataset.poste;
      if (key === "stop") p.stop = !p.stop;
      if (key === "test") p.test = !p.test;
      if (key === "drain") p.drain = !p.drain;
      if (key === "bell" && pressures(p).flow) p.muted = !p.muted;
      if (key === "clapet") p.note = pressures(p).flow ? "Le clapet est ouvert : l’eau passe vers le réseau et la cloche." : "Le clapet est fermé tant qu’aucun débit ne le soulève.";
      else if (key !== "bell") p.note = "";
      if (key !== "bell") p.muted = false;
      p.found = key;
      return true;
    },
  };

  function four() {
    if (!state.four) state.four = { id: "voile", running: false, started: 0, speed: 8 };
    return state.four;
  }

  function elapsed(f) {
    if (!f.running) return f.elapsed || 0;
    return (f.elapsed || 0) + (Date.now() - f.started) / 1000 * f.speed;
  }

  window.EssorFour = {
    html() {
      const f = four();
      const spec = specimens.find((s) => s.id === f.id);
      const t = elapsed(f);
      const heat = Math.min(1, t / 30);
      const lost = { r: t >= spec.r, e: t >= spec.e, i: t >= spec.i };
      const face = lost.i ? 20 + Math.min(280, (t - spec.i) * 3) : 20 + heat * 8;
      return `
        ${backAteliers()}
        <h2>Four d’essai, résistance au feu</h2>
        <p class="muted">Modèle pédagogique. R : la paroi reste porteuse. E : flammes et gaz chauds ne traversent pas. I : la face non exposée ne s’échauffe pas au-delà du seuil du modèle. Les durées sont simplifiées pour la séance.</p>
        <div class="bench">
          <div class="four ${f.running ? "on" : ""}">
            <div class="flame" style="opacity:${0.25 + heat * 0.75}"></div>
            <div class="wall ${lost.e ? "breached" : ""}"></div>
            <p>Face exposée · ${Math.round(20 + heat * 900)} °C</p>
            <p>Face non exposée · ${Math.round(face)} °C</p>
            <p class="score">${Math.floor(t / 60)} min ${Math.floor(t % 60)} s</p>
            <div class="criteria">
              <span class="${lost.r ? "ko" : "ok"}">R ${lost.r ? "perdu" : "tenu"}</span>
              <span class="${lost.e ? "ko" : "ok"}">E ${lost.e ? "perdu" : "tenu"}</span>
              <span class="${lost.i ? "ko" : "ok"}">I ${lost.i ? "perdu" : "tenu"}</span>
            </div>
          </div>
          <aside>
            <div class="grid">
              ${specimens.map((s) => `<button type="button" class="choice ${s.id === f.id ? "ok" : ""}" data-specimen="${s.id}"><strong>${s.name}</strong><br><span class="muted">${s.note}</span></button>`).join("")}
            </div>
            <div class="row">
              <button type="button" class="primary" id="fourStart">${f.running ? "Essai en cours" : "Lancer l’essai"}</button>
              <button type="button" class="ghost" id="fourStop">Arrêter</button>
              <button type="button" class="ghost" data-speed="4">Vitesse ×4</button>
              <button type="button" class="ghost" data-speed="12">Vitesse ×12</button>
            </div>
          </aside>
        </div>`;
    },
    tick() {
      if (state.atelier === "four" && state.four && state.four.running) render();
    },
    click(target) {
      const spec = target.closest("[data-specimen]");
      const f = four();
      if (spec) {
        state.four = { id: spec.dataset.specimen, running: false, started: 0, elapsed: 0, speed: f.speed };
        return true;
      }
      if (target.dataset.speed) {
        f.elapsed = elapsed(f);
        f.started = Date.now();
        f.speed = Number(target.dataset.speed);
        return true;
      }
      if (target.id === "fourStart") {
        if (!f.running) {
          f.running = true;
          f.started = Date.now();
        }
        return true;
      }
      if (target.id === "fourStop") {
        f.elapsed = elapsed(f);
        f.running = false;
        return true;
      }
      return false;
    },
  };

  window.EssorSsiFace = {
    html(s) {
      const alarmZone = s.zones.find((z) => z.alarm);
      const fault = s.zones.some((z) => z.fault);
      const lcd = alarmZone
        ? `ALARME FEU  ${alarmZone.name}`
        : fault ? "DERANGEMENT  Archives N2" : s.secured ? "MISE EN SECURITE" : "SYSTEME EN VEILLE";
      return `
        <div class="face">
          <div class="face-lcd">${lcd}</div>
          <div class="face-leds">
            <span class="${alarmZone ? "hot" : ""}">Feu</span>
            <span class="${fault ? "warn" : ""}">Dérangement</span>
            <span class="${s.ack ? "ok" : ""}">Acquitté</span>
            <span class="${s.secured ? "hot" : ""}">Mise en sécurité</span>
          </div>
          <div class="face-zones">
            ${s.zones.map((z, i) => `<button type="button" class="face-zone ${z.alarm ? "alarm" : ""} ${z.fault ? "fault" : ""}" data-zone="${i}">${z.name}<br>${z.alarm ? "FEU" : z.fault ? "DER" : "VEILLE"}</button>`).join("")}
          </div>
          <div class="row">
            <button type="button" class="ghost" id="fault">Dérangement</button>
            <button type="button" class="primary" id="ack">Acquit signal sonore</button>
            <button type="button" class="ghost" id="doubtYes">Levée de doute confirmée</button>
            <button type="button" class="ghost" id="doubtNo">Levée de doute infirmée</button>
            <button type="button" class="ghost" id="secure">Mise en sécurité</button>
            <button type="button" class="ghost" id="resetSsi">Réarmement</button>
          </div>
          <div class="door ${s.secured ? "closed" : ""}"><span>${s.secured ? "Porte coupe-feu fermée" : "Porte coupe-feu en attente"}</span></div>
        </div>`;
    },
  };
})();
