(function () {
  const specimens = [
    { id: "voile", name: "Voile béton armé, 10 cm", note: "Porteur. Les trois critères tiennent longtemps dans ce modèle.", r: 95, e: 120, i: 70 },
    { id: "banche15", name: "Béton banché, 15 cm", note: "Non porteur ici. L’isolation arrive avant l’étanchéité.", r: 999, e: 110, i: 55 },
    { id: "banche30", name: "Béton banché, 30 cm", note: "Masse plus forte : l’isolation tient plus longtemps.", r: 999, e: 140, i: 100 },
    { id: "brique", name: "Brique pleine, 20 cm, enduite", note: "Maçonnerie. Le modèle fait céder l’isolation avant la stabilité.", r: 80, e: 90, i: 48 },
    { id: "parpaing", name: "Bloc béton creux, 20 cm", note: "Paroi creuse. Les critères tombent plus tôt.", r: 45, e: 40, i: 28 },
    { id: "porte", name: "Porte non coupe-feu", note: "Ni étanchéité ni isolation dès le début de l’essai.", r: 12, e: 6, i: 4 },
  ];

  const organs = {
    arrivee: ["Arrivée d’eau", "L’eau arrive sous la vanne d’arrêt. Tant que cette vanne est ouverte, le poste est alimenté."],
    amont: ["Manomètre amont", "Il indique la pression avant le clapet. Elle reste proche de la pression du réseau, même pendant un essai."],
    stop: ["Vanne d’arrêt", "C’est le gros volant en bas du poste. Ouverte, le réseau est en eau. Fermée, plus rien n’est alimenté au-dessus. On ne la referme pas par mégarde."],
    clapet: ["Clapet d’alarme", "En veille, il est fermé et retient l’eau du réseau. Dès qu’une tête débite, ou qu’on ouvre l’essai, il se soulève et laisse passer l’eau vers la cloche."],
    aval: ["Manomètre aval", "Il indique la pression du réseau, au-dessus du clapet. En veille elle est stable. Un débit la fait chuter."],
    retard: ["Chambre de retard", "Elle se remplit quand le clapet s’ouvre. Elle évite que la cloche parte sur une simple variation de pression. Quand elle est pleine, la cloche sonne."],
    bell: ["Cloche", "Elle sonne quand l’eau arrive après la chambre de retard. C’est l’alarme hydraulique du poste."],
    gong: ["Arrêt du gong", "Ce robinet coupe le son de la cloche. Il ne remet pas le poste en veille et ne ferme pas l’eau."],
    test: ["Vanne d’essai", "On l’ouvre pour vérifier la cloche sans casser une tête. Le manomètre aval baisse, la chambre se remplit, la cloche sonne."],
    drain: ["Vanne de vidange", "Elle vide le poste. On ne la laisse pas ouverte en service."],
    reseau: ["Départ réseau", "La colonne monte vers les têtes. En veille, elle est pleine d’eau sous pression."],
  };

  function poste() {
    if (!state.poste) {
      state.poste = { stop: true, test: false, drain: false, gongClosed: false, selected: "stop", flowAt: 0 };
    }
    return state.poste;
  }

  function pressures(p) {
    const amont = 7.2;
    let aval = p.stop ? 6.4 : 0;
    if (p.stop && p.test) aval = 2.1;
    if (p.stop && p.drain) aval = Math.min(aval, 1.2);
    const flow = p.stop && (p.test || p.drain);
    if (flow && !p.flowAt) p.flowAt = Date.now();
    if (!flow) p.flowAt = 0;
    const filled = flow && Date.now() - p.flowAt > 2200;
    const ringing = filled && !p.gongClosed;
    let status = "Veille · réseau en eau, cloche au repos";
    if (!p.stop) status = "Vanne d’arrêt fermée · le réseau n’est plus alimenté";
    else if (flow && !filled) status = "Débit · la chambre de retard se remplit";
    else if (ringing) status = "Alarme · la cloche sonne";
    else if (filled) status = "Débit · son de cloche coupé";
    return { amont, aval, flow, filled, ringing, status };
  }

  function needle(bar) {
    return -120 + (Math.max(0, Math.min(16, bar)) / 16) * 240;
  }

  function gauge(bar, title) {
    const rot = needle(bar);
    return `
      <svg viewBox="0 0 120 120" class="gauge" aria-hidden="true">
        <circle cx="60" cy="58" r="46" fill="#fff" stroke="#444" stroke-width="3"/>
        ${[0, 4, 8, 12, 16].map((n) => {
          const a = (-120 + (n / 16) * 240) * Math.PI / 180;
          return `<text x="${60 + Math.sin(a) * 28}" y="${63 - Math.cos(a) * 28}" text-anchor="middle" font-size="14" fill="#222">${n}</text>`;
        }).join("")}
        <line x1="60" y1="64" x2="60" y2="36" stroke="#b42318" stroke-width="3" transform="rotate(${rot} 60 58)"/>
        <circle cx="60" cy="58" r="4" fill="#222"/>
      </svg>
      <strong>${title}</strong>
      <p class="readout">${bar.toFixed(1)} bar</p>`;
  }

  function valve(open, name) {
    return `
      <div class="handwheel ${open ? "open" : "shut"}" aria-hidden="true"><span></span></div>
      <strong>${name}</strong>
      <em>${open ? "Ouverte" : "Fermée"}</em>`;
  }

  window.EssorPoste = {
    html() {
      const p = poste();
      const pr = pressures(p);
      const wetUp = p.stop;
      const selected = organs[p.selected] || organs.stop;
      return `
        ${backAteliers()}
        <h2>Poste de contrôle sous eau</h2>
        <p class="lead">Lisez le poste de bas en haut. L’eau arrive en bas, traverse la vanne d’arrêt, puis le clapet, et monte vers les têtes. Bleu : en eau. Gris : vide. Cliquez un organe pour lire son rôle, puis manœuvrez-le.</p>
        <p class="status-line">${pr.status}</p>
        <div class="poste-board">
          <div class="riser">
            <button type="button" class="organ-card ${p.selected === "bell" ? "on" : ""} ${pr.ringing ? "alarm" : ""}" data-select="bell">
              <div class="bell ${pr.ringing ? "ring" : ""}">Cloche</div>
              <strong>Cloche</strong><em>${pr.ringing ? "Sonne" : pr.filled ? "Son coupé" : "Au repos"}</em>
            </button>
            <button type="button" class="organ-card ${p.selected === "gong" ? "on" : ""}" data-select="gong">
              <strong>Arrêt du gong</strong><em>${p.gongClosed ? "Son coupé" : "Son libre"}</em>
            </button>
            <button type="button" class="organ-card ${p.selected === "retard" ? "on" : ""}" data-select="retard">
              <div class="chamber"><i style="height:${pr.filled ? "100%" : pr.flow ? "55%" : "8%"}"></i></div>
              <strong>Chambre de retard</strong><em>${pr.filled ? "Pleine" : pr.flow ? "En remplissage" : "Vide"}</em>
            </button>
            <div class="pipe-row">
              <button type="button" class="organ-card ${p.selected === "amont" ? "on" : ""}" data-select="amont">${gauge(pr.amont, "Amont")}</button>
              <div class="riser-pipe ${wetUp ? "wet" : "dry"}"><span>Clapet</span></div>
              <button type="button" class="organ-card ${p.selected === "aval" ? "on" : ""}" data-select="aval">${gauge(pr.aval, "Aval")}</button>
            </div>
            <button type="button" class="organ-card wide ${p.selected === "clapet" ? "on" : ""}" data-select="clapet">
              <strong>Clapet d’alarme</strong><em>${pr.flow ? "Ouvert, l’eau passe" : "Fermé, veille"}</em>
            </button>
            <button type="button" class="organ-card wide ${p.selected === "reseau" ? "on" : ""}" data-select="reseau">
              <div class="heads ${wetUp ? "wet" : "dry"}"><i></i><i></i><i></i><span>Têtes du réseau</span></div>
            </button>
            <div class="pipe-row">
              <button type="button" class="organ-card ${p.selected === "test" ? "on" : ""}" data-select="test">${valve(p.test, "Vanne d’essai")}</button>
              <button type="button" class="organ-card ${p.selected === "stop" ? "on" : ""}" data-select="stop">${valve(p.stop, "Vanne d’arrêt")}</button>
              <button type="button" class="organ-card ${p.selected === "drain" ? "on" : ""}" data-select="drain">${valve(p.drain, "Vanne de vidange")}</button>
            </div>
            <button type="button" class="organ-card wide ${p.selected === "arrivee" ? "on" : ""}" data-select="arrivee">
              <div class="inlet wet"></div>
              <strong>Arrivée d’eau</strong><em>7,2 bar</em>
            </button>
          </div>
          <aside class="explain">
            <p class="kicker">Organe sélectionné</p>
            <h3>${selected[0]}</h3>
            <p>${selected[1]}</p>
            <div class="row" id="posteActions"></div>
            <p class="muted">Manœuvre guidée</p>
            <ol class="steps">
              <li>Repérez la vanne d’arrêt, en bas, et vérifiez qu’elle est ouverte.</li>
              <li>Lisez les deux manomètres. En veille, l’aval reste stable.</li>
              <li>Ouvrez la vanne d’essai. Attendez que la chambre se remplisse et que la cloche sonne.</li>
              <li>Coupez le gong. Le débit continue, seul le son s’arrête.</li>
              <li>Refermez l’essai, puis remettez le gong en service.</li>
            </ol>
            <button type="button" class="ghost" id="posteReset">Remettre le poste en veille</button>
          </aside>
        </div>`;
    },
    after() {
      const p = poste();
      const box = document.getElementById("posteActions");
      if (!box) return;
      const key = p.selected;
      if (key === "stop" || key === "test" || key === "drain") {
        const open = p[key];
        box.innerHTML = `<button type="button" class="primary" data-move="${key}">${open ? "Fermer" : "Ouvrir"}</button>`;
      } else if (key === "gong") {
        box.innerHTML = `<button type="button" class="primary" data-move="gong">${p.gongClosed ? "Remettre le son" : "Couper le son"}</button>`;
      } else if (key === "bell") {
        box.innerHTML = `<p class="muted">La cloche ne se manœuvre pas. Elle suit le débit et l’arrêt du gong.</p>`;
      }
    },
    tick() {
      if (state.atelier !== "sprinkleur" || !state.poste) return;
      const before = state.poste._mark;
      const pr = pressures(state.poste);
      const mark = `${pr.status}|${pr.filled}|${pr.ringing}`;
      if (before && before !== mark) {
        state.poste._mark = mark;
        render();
      } else state.poste._mark = mark;
    },
    click(target) {
      const pick = target.closest("[data-select]");
      const move = target.closest("[data-move]");
      const p = poste();
      if (pick) {
        p.selected = pick.dataset.select;
        return true;
      }
      if (target.id === "posteReset") {
        state.poste = null;
        return true;
      }
      if (!move) return false;
      const key = move.dataset.move;
      if (key === "gong") p.gongClosed = !p.gongClosed;
      else p[key] = !p[key];
      if (key !== "gong") p.gongClosed = false;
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

  function criterion(letter, title, text, lost) {
    return `<article class="crit ${lost ? "ko" : "ok"}"><strong>${letter}</strong><span>${title}</span><em>${lost ? "Perdu" : "Encore tenu"}</em><p>${text}</p></article>`;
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
        <p class="lead">Le feu est à gauche. La paroi sépare le feu de la face arrière. Trois questions différentes : la paroi tient-elle, laisse-t-elle passer le feu, la face arrière chauffe-t-elle ?</p>
        <div class="four-board">
          <div class="oven">
            <div class="oven-fire" style="background: #9a3412">
              <strong>Côté feu</strong>
              <span>Face exposée</span>
              <b>${Math.round(20 + heat * 900)} °C</b>
            </div>
            <div class="oven-wall ${lost.e ? "breached" : ""} ${lost.r ? "fallen" : ""}">Paroi</div>
            <div class="oven-back">
              <strong>Côté abrité</strong>
              <span>Face non exposée</span>
              <b>${Math.round(face)} °C</b>
            </div>
          </div>
          <p class="score">${spec.name} · ${Math.floor(t / 60)} min ${Math.floor(t % 60)} s d’essai</p>
          <div class="crits">
            ${criterion("R", "Résistance mécanique", "La paroi doit rester en place et porter, si elle est porteuse.", lost.r)}
            ${criterion("E", "Étanchéité", "Flammes et gaz chauds ne doivent pas traverser.", lost.e)}
            ${criterion("I", "Isolation", "La face arrière ne doit pas s’échauffer au point d’allumer ce qui est derrière.", lost.i)}
          </div>
          <div class="row">
            <button type="button" class="primary" id="fourStart">${f.running ? "Essai en cours" : "Lancer l’essai"}</button>
            <button type="button" class="ghost" id="fourStop">Arrêter</button>
            <button type="button" class="ghost" data-speed="4">Plus lent</button>
            <button type="button" class="ghost" data-speed="12">Plus rapide</button>
          </div>
          <h3>Choisir la paroi</h3>
          <div class="grid">
            ${specimens.map((s) => `<button type="button" class="choice ${s.id === f.id ? "ok" : ""}" data-specimen="${s.id}"><strong>${s.name}</strong><br>${s.note}</button>`).join("")}
          </div>
        </div>`;
    },
    tick() {
      if (state.atelier === "four" && state.four && state.four.running) render();
    },
    click(target) {
      const spec = target.closest("[data-specimen]");
      const f = four();
      if (spec) {
        state.four = { id: spec.dataset.specimen, running: false, started: 0, elapsed: 0, speed: f.speed || 8 };
        return true;
      }
      if (target.dataset.speed) {
        f.elapsed = elapsed(f);
        f.started = Date.now();
        f.speed = Number(target.dataset.speed);
        return true;
      }
      if (target.id === "fourStart") {
        if (!f.running) { f.running = true; f.started = Date.now(); }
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
      const ecs = alarmZone ? `FEU  ${alarmZone.name}` : fault ? "DERANGEMENT  Archives" : "VEILLE  aucune alarme";
      const cmsi = s.secured ? "MISE EN SECURITE EN COURS" : "VEILLE  fonctions au repos";
      return `
        <div class="ssi-desk">
          <section class="unit">
            <header><strong>ECS</strong><span>Détection · il affiche où est l’alarme</span></header>
            <div class="lcd">${ecs}</div>
            <div class="leds">
              <span class="${alarmZone ? "hot" : ""}">Feu</span>
              <span class="${fault ? "warn" : ""}">Dérangement</span>
              <span class="ok">Sous tension</span>
            </div>
            <p class="unit-help">Cliquez une zone pour simuler un détecteur ou un déclencheur.</p>
            <div class="face-zones">
              ${s.zones.map((z, i) => `<button type="button" class="face-zone ${z.alarm ? "alarm" : ""} ${z.fault ? "fault" : ""}" data-zone="${i}"><b>${z.name}</b><br>${z.alarm ? "Alarme feu" : z.fault ? "Dérangement" : "Veille"}</button>`).join("")}
            </div>
            <button type="button" class="ghost" id="fault">Simuler un dérangement archives</button>
          </section>
          <section class="unit">
            <header><strong>CMSI</strong><span>Mise en sécurité · il commande les portes et l’évacuation</span></header>
            <div class="lcd">${cmsi}</div>
            <ol class="todo">
              <li class="${alarmZone ? "done" : ""}">Lire la zone sur l’ECS.</li>
              <li class="${s.ack ? "done" : ""}">Acquitter le signal sonore. L’alarme reste affichée.</li>
              <li class="${s.doubt ? "done" : ""}">Lever le doute : confirmer ou infirmer le feu.</li>
              <li class="${s.secured ? "done" : ""}">Commander la mise en sécurité seulement si le feu est confirmé.</li>
              <li>Réarmer seulement quand tout est revenu en veille.</li>
            </ol>
            <div class="row">
              <button type="button" class="primary" id="ack">Acquitter le son</button>
              <button type="button" class="ghost" id="doubtYes">Feu confirmé</button>
              <button type="button" class="ghost" id="doubtNo">Alarme infirmée</button>
              <button type="button" class="ghost" id="secure">Mise en sécurité</button>
              <button type="button" class="ghost" id="resetSsi">Réarmer</button>
            </div>
            <div class="door ${s.secured ? "closed" : ""}">
              <strong>Porte coupe-feu du hall</strong>
              <span>${s.secured ? "Fermée par la mise en sécurité" : "Encore ouverte, en attente"}</span>
            </div>
            <p class="muted">${s.ack ? "Le son est acquitté." : "Le son est actif dès la première alarme."} ${s.doubt === "oui" ? "Levée de doute : feu confirmé." : s.doubt === "non" ? "Levée de doute : alarme infirmée." : "Levée de doute pas encore faite."}</p>
          </section>
        </div>`;
    },
  };
})();
