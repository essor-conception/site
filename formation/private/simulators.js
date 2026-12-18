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
    tete: ["Tête sprinkler", "La tête est fermée par une ampoule. La chaleur la fait éclater : seule cette tête débite. Le clapet s’ouvre, la chambre se remplit, la cloche sonne."],
  };

  function poste() {
    if (!state.poste) {
      state.poste = { stop: true, test: false, drain: false, gongClosed: false, head: null, view: "poste", selected: "stop", flowAt: 0 };
    }
    return state.poste;
  }

  function pressures(p) {
    const amont = 7.2;
    let aval = p.stop ? 6.4 : 0;
    if (p.stop && p.test) aval = 2.1;
    if (p.stop && p.head) aval = Math.min(aval, 1.8);
    if (p.stop && p.drain) aval = Math.min(aval, 1.2);
    const flow = p.stop && (p.test || p.drain || p.head);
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

  function pipe(d, wet, flowing) {
    return `
      <path class="pipe-case" d="${d}"/>
      <path class="pipe ${wet ? "wet" : "dry"} ${flowing ? "flowing" : ""}" d="${d}"/>`;
  }

  function mark(p, key) {
    return p.selected === key ? " on" : "";
  }

  function wheel(cx, cy, open, move, label, stateText, selected, side) {
    const stateLabel = stateText || (open ? "Ouverte" : "Fermée");
    const caption = side === "right"
      ? `<text x="42" y="-4" class="tag">${label}</text><text x="42" y="16" class="sub">${stateLabel}</text>`
      : side === "above"
        ? `<text y="-56" text-anchor="middle" class="tag">${label}</text><text y="-40" text-anchor="middle" class="sub">${stateLabel}</text>`
        : `<text y="46" text-anchor="middle" class="tag">${label}</text><text y="62" text-anchor="middle" class="sub">${stateLabel}</text>`;
    return `
      <g class="hit${selected ? " on" : ""}" data-select="${move}" data-move="${move}" transform="translate(${cx} ${cy})">
        <circle r="36" fill="transparent"/>
        <circle class="halo" r="30" fill="#f7f1e6" stroke="#6d6254" stroke-width="2"/>
        <g class="wheel ${open ? "" : "shut"}">
          <circle r="22" fill="#f3d2d2" stroke="#8e1d1d" stroke-width="5"/>
          <circle r="7" fill="#8e1d1d"/>
          <path d="M0 0 V-18 M0 0 L16 10 M0 0 L-16 10" stroke="#8e1d1d" stroke-width="4" stroke-linecap="round"/>
        </g>
        ${caption}
      </g>`;
  }

  function dial(cx, cy, bar, key, label, selected, place) {
    const above = place === "above";
    const rot = needle(bar);
    const ticks = [0, 4, 8, 12, 16].map((n) => {
      const a = (-120 + (n / 16) * 240) * Math.PI / 180;
      const x1 = Math.sin(a) * 40;
      const y1 = -Math.cos(a) * 40;
      const x2 = Math.sin(a) * 48;
      const y2 = -Math.cos(a) * 48;
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#334155" stroke-width="2"/>
        <text x="${Math.sin(a) * 28}" y="${5 - Math.cos(a) * 28}" text-anchor="middle" class="tick">${n}</text>`;
    }).join("");
    return `
      <g class="hit${selected ? " on" : ""}" data-select="${key}" transform="translate(${cx} ${cy})">
        <circle class="halo" r="58" fill="#f8f5ef" stroke="#243044" stroke-width="5"/>
        <circle r="50" fill="#fff" stroke="#94a3b8" stroke-width="1"/>
        ${ticks}
        <line class="needle" x1="0" y1="10" x2="0" y2="-34" stroke="#b42318" stroke-width="3" transform="rotate(${rot})"/>
        <circle r="5" fill="#1c1915"/>
        <text y="${above ? -78 : 78}" text-anchor="middle" class="tag">${label}</text>
        <text y="${above ? -62 : 96}" text-anchor="middle" class="sub">${bar.toFixed(1)} bar</text>
      </g>`;
  }

  function station(p, pr) {
    const wet = p.stop;
    const down = wet && !p.drain;
    const water = pr.filled ? 86 : pr.flow ? 46 : 8;
    return `
      <svg class="station-svg" viewBox="0 0 980 860" role="img" aria-label="Poste de contrôle sous eau">
        <rect width="980" height="860" fill="#d9e4df"/>
        <rect x="16" y="16" width="948" height="828" rx="12" fill="#eef3ef" stroke="#b7c4bc"/>
        <text x="36" y="46" class="tag">Poste sous eau · l’eau monte de l’arrivée vers les têtes</text>
        ${pipe("M78 790 H340", true, false)}
        ${pipe("M340 790 V660", wet, pr.flow)}
        ${pipe("M340 590 V500", wet, pr.flow)}
        ${pipe("M340 400 V300", down, pr.flow)}
        ${pipe("M340 250 V96", down, pr.flow)}
        ${pipe("M340 280 H700", down, pr.flow)}
        ${pipe("M340 370 H150", pr.flow, pr.flow)}
        ${pipe("M150 370 V430", pr.flow, pr.flow)}
        ${pipe("M150 300 V250", pr.flow, pr.flow)}
        ${pipe("M150 190 V150", pr.filled && !p.gongClosed, pr.ringing)}
        ${pipe("M700 280 V168 H642", down, pr.flow)}
        ${pipe("M700 280 H820 V292", down, p.test && wet)}
        ${pipe("M820 292 V340", down, p.test && wet)}
        ${pipe("M340 540 H470", wet, p.drain && wet)}
        ${pipe("M340 730 H200", true, false)}
        <g class="hit${mark(p, "arrivee")}" data-select="arrivee">
          <rect class="halo" x="36" y="768" width="78" height="44" rx="6" fill="#1f4e79"/>
          <text x="75" y="795" text-anchor="middle" class="on-dark">Arrivée</text>
        </g>
        ${dial(200, 680, pr.amont, "amont", "Manomètre amont", p.selected === "amont")}
        <g class="hit${mark(p, "stop")}" data-select="stop" data-move="stop">
          <rect x="318" y="598" width="44" height="54" rx="4" fill="#8e1d1d"/>
          <rect x="326" y="606" width="28" height="38" rx="3" fill="#c98484"/>
        </g>
        ${wheel(340, 625, p.stop, "stop", "Vanne d’arrêt", p.stop ? "Ouverte" : "Fermée", p.selected === "stop", "right")}
        <g class="hit${mark(p, "clapet")}" data-select="clapet">
          <rect class="halo" x="286" y="408" width="108" height="92" rx="12" fill="#b4532a" stroke="#7c2d12" stroke-width="3"/>
          <circle cx="340" cy="454" r="26" fill="#f4efe6" stroke="#7c2d12" stroke-width="3"/>
          <line x1="340" y1="454" x2="${pr.flow ? 358 : 340}" y2="${pr.flow ? 436 : 430}" stroke="#7c2d12" stroke-width="5" stroke-linecap="round"/>
          <text x="408" y="448" class="tag">Clapet d’alarme</text>
          <text x="408" y="468" class="sub">${pr.flow ? "Ouvert" : "Fermé, veille"}</text>
        </g>
        ${dial(700, 168, pr.aval, "aval", "Manomètre aval", p.selected === "aval", "above")}
        <g class="hit${mark(p, "retard")}" data-select="retard">
          <rect class="halo" x="122" y="318" width="56" height="108" rx="10" fill="#fff" stroke="#1f4e79" stroke-width="3"/>
          <rect class="water" x="128" y="${420 - water}" width="44" height="${water}" fill="#1f6f8c"/>
          <text x="108" y="348" text-anchor="end" class="tag">Chambre</text>
          <text x="108" y="366" text-anchor="end" class="tag">de retard</text>
          <text x="108" y="386" text-anchor="end" class="sub">${pr.filled ? "Pleine" : pr.flow ? "Se remplit" : "Vide"}</text>
        </g>
        <g class="hit${mark(p, "bell")}${pr.ringing ? " alarm" : ""}" data-select="bell" transform="translate(150 92)">
          <g class="${pr.ringing ? "ring" : ""}">
            <path class="halo" d="M-34 16 Q-34 -30 0 -36 Q34 -30 34 16 Z" fill="#9f1d1d"/>
            <rect x="-40" y="14" width="80" height="10" rx="3" fill="#7f1d1d"/>
            <circle cy="30" r="5" fill="#3f3a32"/>
          </g>
          <text x="52" y="4" class="tag">Cloche</text>
          <text x="52" y="24" class="sub">${pr.ringing ? "Sonne" : pr.filled ? "Son coupé" : "Au repos"}</text>
        </g>
        ${wheel(150, 220, !p.gongClosed, "gong", "Arrêt du gong", p.gongClosed ? "Son coupé" : "Son libre", p.selected === "gong", "right")}
        ${wheel(820, 292, p.test, "test", "Vanne d’essai", p.test ? "Ouverte" : "Fermée", p.selected === "test", "above")}
        <path d="M808 352 h24 l-6 16 h-12 z" fill="#8a847a"/>
        <text x="820" y="388" text-anchor="middle" class="sub">${!p.test ? "Essai fermé" : wet ? "Égout" : "Essai ouvert, sans eau"}</text>
        ${wheel(470, 540, p.drain, "drain", "Vidange", p.drain ? "Ouverte" : "Fermée", p.selected === "drain", "right")}
        <g class="hit${mark(p, "reseau")}" data-select="reseau" data-view="reseau">
          <rect class="halo" x="368" y="58" width="210" height="36" rx="6" fill="${down ? "#1f4e79" : "#8a847a"}"/>
          <text x="473" y="81" text-anchor="middle" class="on-dark">Vers les locaux protégés</text>
        </g>
      </svg>`;
  }

  function pendant(x, pipeY, id, open, wet, selected) {
    const y = pipeY + 34;
    return `
      <g class="hit${selected && open ? " on" : ""}" data-head="${id}" data-select="tete">
        <circle cx="${x}" cy="${y}" r="20" fill="transparent"/>
        <line x1="${x}" y1="${pipeY + 6}" x2="${x}" y2="${y - 8}" stroke="#1f4e79" stroke-width="2.5"/>
        <rect x="${x - 9}" y="${y - 9}" width="18" height="5" rx="1" fill="#8e1d1d"/>
        <circle cx="${x}" cy="${y + 3}" r="6" fill="${open ? "#1f6f8c" : "#fff7ea"}" stroke="#8e1d1d" stroke-width="2"/>
        <path d="M${x - 11} ${y + 11} h22" stroke="#8e1d1d" stroke-width="2"/>
        ${open && wet ? `<path class="spray" d="M${x} ${y + 13} l-18 40 M${x} ${y + 13} l-6 44 M${x} ${y + 13} l6 44 M${x} ${y + 13} l18 40"/>` : ""}
      </g>`;
  }

  function rooms(p, pr) {
    const heads = [];
    [["o", 86], ["e", 546]].forEach(([prefix, left]) => {
      for (let i = 0; i < 8; i++) {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const x = left + 36 + col * 78;
        const pipeY = 168 + row * 108;
        heads.push(pendant(x, pipeY, prefix + i, p.head === prefix + i, p.stop, p.selected === "tete"));
      }
    });
    const westFlow = Boolean(p.stop && p.head && p.head[0] === "o");
    const eastFlow = Boolean(p.stop && p.head && p.head[0] === "e");
    const fed = Boolean(p.head && p.stop);
    return `
      <svg class="station-svg rooms" viewBox="0 0 960 620" role="img" aria-label="Locaux protégés par les têtes">
        <rect width="960" height="620" fill="#d5e0ea"/>
        <text x="28" y="30" class="tag">Locaux protégés · une tête ouverte fait réagir le poste</text>
        <rect x="48" y="52" width="400" height="430" fill="#f4f0e6" stroke="#6d6254" stroke-width="2"/>
        <rect x="512" y="52" width="400" height="430" fill="#f4f0e6" stroke="#6d6254" stroke-width="2"/>
        <rect x="48" y="52" width="400" height="46" fill="#d5ddd6"/>
        <rect x="512" y="52" width="400" height="46" fill="#d5ddd6"/>
        <rect x="48" y="446" width="400" height="36" fill="#c4b49a"/>
        <rect x="512" y="446" width="400" height="36" fill="#c4b49a"/>
        <text x="248" y="82" text-anchor="middle" class="tag">Réserve ouest</text>
        <text x="712" y="82" text-anchor="middle" class="tag">Réserve est</text>
        ${pipe("M78 168 H418", p.stop, westFlow)}
        ${pipe("M78 276 H418", p.stop, westFlow)}
        ${pipe("M78 168 V276", p.stop, westFlow)}
        ${pipe("M542 168 H882", p.stop, eastFlow)}
        ${pipe("M542 276 H882", p.stop, eastFlow)}
        ${pipe("M882 168 V276", p.stop, eastFlow)}
        ${pipe("M78 168 H48 V500 H480", p.stop, fed)}
        ${pipe("M882 168 H912 V500 H480", p.stop, fed)}
        ${pipe("M480 500 V560", p.stop, fed)}
        <text x="480" y="584" text-anchor="middle" class="sub">Depuis le poste</text>
        <rect x="78" y="392" width="64" height="54" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="162" y="404" width="70" height="42" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="256" y="386" width="78" height="60" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="352" y="400" width="68" height="46" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="542" y="398" width="70" height="48" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="632" y="384" width="74" height="62" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="726" y="402" width="80" height="44" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="822" y="390" width="62" height="56" fill="#d7c4a3" stroke="#8a7355"/>
        ${heads.join("")}
        <text x="480" y="606" text-anchor="middle" class="sub">${p.stop ? "Réseau en eau · aval " + pr.aval.toFixed(1) + " bar · " + (p.head ? pr.status : "cliquez une tête pour ouvrir l’ampoule") : "Vanne d’arrêt fermée · réseau vide"}</text>
      </svg>`;
  }

  window.EssorPoste = {
    html() {
      const p = poste();
      const pr = pressures(p);
      const selected = organs[p.selected] || organs.stop;
      return `
        ${backAteliers()}
        <h2>Poste de contrôle sous eau</h2>
        <p class="lead">L’eau arrive en bas, traverse la vanne d’arrêt, puis le clapet, et monte vers les têtes. Cliquez un volant pour l’ouvrir ou le fermer. Dans les locaux, cliquez une tête pour simuler l’éclatement de l’ampoule.</p>
        <p class="status-line">${pr.status}</p>
        <div class="row">
          <button type="button" class="${p.view === "poste" ? "primary" : "ghost"}" data-view="poste">Voir le poste</button>
          <button type="button" class="${p.view === "reseau" ? "primary" : "ghost"}" data-view="reseau">Voir les locaux protégés</button>
        </div>
        <p class="scroll-hint muted">Sur petit écran, faites défiler le schéma pour voir tout le poste.</p>
        <div class="poste-board">
          <div class="poste-scroll">${p.view === "reseau" ? rooms(p, pr) : station(p, pr)}</div>
          <aside class="explain">
            <p class="kicker">Organe sélectionné</p>
            <h3>${selected[0]}</h3>
            <p>${selected[1]}</p>
            <div class="row" id="posteActions"></div>
            <p class="muted">Manœuvre guidée</p>
            <ol class="steps">
              <li>Repérez la vanne d’arrêt, en bas, et vérifiez qu’elle est ouverte.</li>
              <li>Lisez les deux manomètres. En veille, l’aval reste stable.</li>
              <li>Ouvrez la vanne d’essai, ou une tête dans les locaux. Attendez que la chambre se remplisse et que la cloche sonne.</li>
              <li>Coupez le gong. Le débit continue, seul le son s’arrête.</li>
              <li>Refermez l’essai ou la tête, puis remettez le gong en service.</li>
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
      } else       if (key === "bell") {
        box.innerHTML = `<p class="muted">La cloche ne se manœuvre pas. Elle suit le débit et l’arrêt du gong.</p>`;
      } else if (key === "tete") {
        box.innerHTML = `<p class="muted">${p.head ? "Une tête est ouverte. Cliquez-la de nouveau pour la refermer." : "Ouvrez les locaux protégés, puis cliquez une tête."}</p>`;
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
      const view = target.closest("[data-view]");
      const head = target.closest("[data-head]");
      const move = target.closest("[data-move]");
      const pick = target.closest("[data-select]");
      const p = poste();
      if (view && !head) {
        p.view = view.dataset.view;
        if (p.view === "reseau") p.selected = "tete";
        return true;
      }
      if (head) {
        p.head = p.head === head.dataset.head ? null : head.dataset.head;
        p.selected = "tete";
        p.view = "reseau";
        if (p.head) p.gongClosed = false;
        return true;
      }
      if (target.id === "posteReset") {
        state.poste = null;
        return true;
      }
      if (move) {
        const key = move.dataset.move;
        if (key === "gong") p.gongClosed = !p.gongClosed;
        else p[key] = !p[key];
        if (key !== "gong") p.gongClosed = false;
        p.selected = key;
        return true;
      }
      if (pick) {
        p.selected = pick.dataset.select;
        return true;
      }
      return false;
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
