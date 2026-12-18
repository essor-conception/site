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
    arrivee: ["Arrivée d’eau", "L’eau arrive sous la vanne d’arrêt depuis les sources. Tant qu’une source et la vanne d’arrêt sont ouvertes, le poste est alimenté."],
    sourceA: ["Source A", "Source dite de type A : pompe, surpresseur ou réservoir sous pression, dimensionné pour les cinq sprinkleurs les plus défavorisés pendant 30 minutes. Article MS 28 du règlement des ERP."],
    sourceB: ["Source B", "Source dite de type B : pompe puisant dans sa propre réserve, ou surpresseur, dimensionné pour le débit maximal pendant 90 minutes en risque HH, 60 minutes en risque OH, 30 minutes en risque LH. Article MS 28."],
    valveA: ["Vanne de la source A", "Elle isole la source A. En maintenance, la source B doit rester disponible : les deux pompes ne doivent pas être indisponibles en même temps."],
    valveB: ["Vanne de la source B", "Elle isole la source B. Fermer A et B en même temps prive le poste d’eau."],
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
    if (!state.poste) state.poste = freshPoste();
    return state.poste;
  }

  function freshPoste() {
    return {
      stop: true, test: false, drain: false, gongClosed: false, head: null,
      valveA: true, valveB: true, view: "poste", selected: "stop", flowAt: 0,
      scenario: null, fireOut: false, lookedGauge: false, lookedA: false, lookedB: false,
    };
  }

  function fed(p) {
    return p.valveA || p.valveB;
  }

  function pressures(p) {
    const supply = fed(p);
    const amont = supply ? 7.2 : 0;
    const live = supply && p.stop;
    let aval = live ? 6.4 : 0;
    if (live && p.test) aval = 2.1;
    if (live && p.head) aval = Math.min(aval, 1.8);
    if (live && p.drain) aval = Math.min(aval, 1.2);
    const flow = live && (p.test || p.drain || p.head);
    if (flow && !p.flowAt) p.flowAt = Date.now();
    if (!flow) p.flowAt = 0;
    const filled = flow && Date.now() - p.flowAt > 2200;
    const ringing = filled && !p.gongClosed;
    const pumpA = flow && p.valveA;
    const pumpB = flow && p.valveB && !p.valveA;
    let status = "Veille · réseau en eau, cloche au repos";
    if (!supply) status = "Sources A et B fermées · le poste n’est plus alimenté";
    else if (!p.stop) status = "Vanne d’arrêt fermée · le réseau n’est plus alimenté";
    else if (flow && !filled) status = "Débit · la chambre de retard se remplit";
    else if (ringing) status = "Alarme · la cloche sonne";
    else if (filled) status = "Débit · son de cloche coupé";
    if (flow && pumpB) status += " · la source B alimente";
    else if (flow && pumpA) status += " · la source A alimente";
    return { amont, aval, flow, filled, ringing, status, supply, live, pumpA, pumpB };
  }

  const scenarios = [
    {
      id: "essai",
      title: "Essai de la cloche",
      brief: "Essai de la cloche sans ouvrir de tête. La vanne d’arrêt doit rester ouverte du début à la fin.",
      start() { return freshPoste(); },
      steps: [
        ["Ouvrir la vanne d’essai", (p) => p.test && p.stop && fed(p)],
        ["Attendre que la cloche sonne", (p, pr) => pr.ringing],
        ["Couper le gong", (p) => p.gongClosed],
        ["Refermer la vanne d’essai", (p) => !p.test],
        ["Remettre le gong en service", (p) => !p.gongClosed],
        ["Vérifier que la vanne d’arrêt est toujours ouverte", (p, pr) => p.stop && !p.test && pr.aval > 5],
      ],
    },
    {
      id: "tete",
      title: "Tête ouverte, ne pas couper l’eau",
      brief: "Une tête s’est ouverte dans la réserve est. Tant que le foyer n’est pas déclaré éteint, la vanne d’arrêt reste ouverte.",
      start() {
        const p = freshPoste();
        p.head = "e2";
        p.view = "reseau";
        p.selected = "tete";
        return p;
      },
      steps: [
        ["Constater l’alarme, sans fermer la vanne d’arrêt", (p, pr) => pr.ringing && p.stop && p.head],
        ["Couper le gong", (p) => p.gongClosed && p.stop],
        ["Garder la vanne d’arrêt ouverte jusqu’à l’extinction", (p) => p.stop && p.fireOut],
        ["Après l’extinction, fermer la vanne d’arrêt", (p) => p.fireOut && !p.stop],
      ],
    },
    {
      id: "arret",
      title: "Vanne d’arrêt restée fermée",
      brief: "Après des travaux, le poste est resté isolé. Le manomètre aval est à zéro. Remettez le réseau en eau.",
      start() {
        const p = freshPoste();
        p.stop = false;
        p.selected = "aval";
        return p;
      },
      steps: [
        ["Lire le manomètre aval", (p) => p.lookedGauge],
        ["Rouvrir la vanne d’arrêt", (p) => p.stop],
        ["Vérifier le retour de la pression aval", (p, pr) => p.stop && pr.aval > 5 && !p.test && !p.drain],
      ],
    },
    {
      id: "vidange",
      title: "Vidange restée ouverte",
      brief: "La vidange n’a pas été refermée. Le poste n’est plus en veille. Refermez-la et contrôlez les manomètres.",
      start() {
        const p = freshPoste();
        p.drain = true;
        p.selected = "drain";
        return p;
      },
      steps: [
        ["Refermer la vidange", (p) => !p.drain],
        ["Vérifier le retour en veille", (p, pr) => !p.drain && p.stop && !p.test && pr.aval > 5 && !pr.flow],
      ],
    },
    {
      id: "sources",
      title: "Maintenance de la source A",
      brief: "La source A est isolée pour entretien. L’article MS 28 interdit de rendre les deux sources indisponibles en même temps. Lisez les deux sources, sans fermer la source B, puis vérifiez qu’elle alimente encore le poste.",
      start() {
        const p = freshPoste();
        p.valveA = false;
        p.view = "sources";
        p.selected = "sourceA";
        return p;
      },
      steps: [
        ["Lire la source A : sa vanne est fermée", (p) => p.lookedA && !p.valveA],
        ["Lire la source B : sa vanne reste ouverte", (p) => p.lookedB && p.valveB],
        ["Ouvrir la vanne d’essai : la source B doit alimenter", (p, pr) => p.test && pr.pumpB && p.valveB && !p.valveA],
        ["Refermer l’essai et laisser la source B disponible", (p) => !p.test && p.valveB && p.stop],
      ],
    },
  ];

  function scenarioProgress(p, pr) {
    const sc = scenarios.find((item) => item.id === p.scenario);
    if (!sc) return null;
    if (!p.stepDone) p.stepDone = 0;
    while (p.stepDone < sc.steps.length && sc.steps[p.stepDone][1](p, pr)) p.stepDone += 1;
    return { sc, reached: p.stepDone, done: p.stepDone === sc.steps.length };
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
      : side === "left"
        ? `<text x="-42" y="-4" text-anchor="end" class="tag">${label}</text><text x="-42" y="16" text-anchor="end" class="sub">${stateLabel}</text>`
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
    const wet = pr.live;
    const down = wet && !p.drain;
    const water = pr.filled ? 86 : pr.flow ? 46 : 8;
    return `
      <svg class="station-svg" viewBox="0 0 980 880" role="img" aria-label="Poste de contrôle sous eau">
        <rect width="980" height="880" fill="#d9e4df"/>
        <rect x="16" y="16" width="948" height="848" rx="12" fill="#eef3ef" stroke="#b7c4bc"/>
        <text x="36" y="46" class="tag">Poste sous eau · l’eau monte de l’arrivée vers les têtes</text>
        ${pipe("M78 790 H340", pr.supply, false)}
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
        ${pipe("M340 730 H200", pr.supply, false)}
        <g class="hit${mark(p, "arrivee")}" data-select="arrivee">
          <rect class="halo" x="36" y="768" width="78" height="44" rx="6" fill="${pr.supply ? "#1f4e79" : "#8a847a"}"/>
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
        <text x="36" y="848" class="sub">${pr.pumpB ? "Pompe B en marche" : pr.pumpA ? "Pompe A en marche" : pr.supply ? "Sources disponibles · pompes à l’arrêt" : "Aucune source ouverte"}</text>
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
        heads.push(pendant(x, pipeY, prefix + i, p.head === prefix + i, pr.live, p.selected === "tete"));
      }
    });
    const westFlow = Boolean(pr.live && p.head && p.head[0] === "o");
    const eastFlow = Boolean(pr.live && p.head && p.head[0] === "e");
    const flowing = Boolean(p.head && pr.live);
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
        ${pipe("M78 168 H418", pr.live, westFlow)}
        ${pipe("M78 276 H418", pr.live, westFlow)}
        ${pipe("M78 168 V276", pr.live, westFlow)}
        ${pipe("M542 168 H882", pr.live, eastFlow)}
        ${pipe("M542 276 H882", pr.live, eastFlow)}
        ${pipe("M882 168 V276", pr.live, eastFlow)}
        ${pipe("M78 168 H48 V500 H480", pr.live, flowing)}
        ${pipe("M882 168 H912 V500 H480", pr.live, flowing)}
        ${pipe("M480 500 V548", pr.live, flowing)}
        <rect x="78" y="392" width="64" height="54" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="162" y="404" width="70" height="42" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="256" y="386" width="78" height="60" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="352" y="400" width="68" height="46" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="542" y="398" width="70" height="48" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="632" y="384" width="74" height="62" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="726" y="402" width="80" height="44" fill="#d7c4a3" stroke="#8a7355"/>
        <rect x="822" y="390" width="62" height="56" fill="#d7c4a3" stroke="#8a7355"/>
        ${heads.join("")}
        <text x="480" y="606" text-anchor="middle" class="sub">${pr.live ? "Réseau en eau · aval " + pr.aval.toFixed(1) + " bar · " + (p.head ? pr.status : "cliquez une tête pour ouvrir l’ampoule") : "Réseau vide · le poste n’alimente plus les têtes"}</text>
      </svg>`;
  }

  function sources(p, pr) {
    const tank = (x, title, note, level, running, key) => `
      <g class="hit${mark(p, key)}" data-select="${key}">
        <rect class="halo" x="${x}" y="78" width="210" height="142" rx="8" fill="#f7f4ee" stroke="#1f4e79" stroke-width="3"/>
        <rect x="${x + 8}" y="${212 - level}" width="194" height="${level}" fill="#1f7a96"/>
        <text x="${x + 105}" y="66" text-anchor="middle" class="tag">${title}</text>
        <text x="${key === "sourceA" ? 28 : 816}" y="248" text-anchor="start" class="sub">${note}</text>
        <text x="${key === "sourceA" ? 28 : 816}" y="266" text-anchor="start" class="sub">${running ? "Pompe en marche" : "Pompe à l’arrêt"}</text>
      </g>`;
    return `
      <svg class="station-svg sources-svg" viewBox="0 0 960 620" role="img" aria-label="Sources d’eau A et B">
        <rect width="960" height="620" fill="#d9e4df"/>
        <rect x="16" y="16" width="928" height="588" rx="12" fill="#eef3ef" stroke="#b7c4bc"/>
        <text x="36" y="48" class="tag">Sources d’eau · article MS 28 du règlement des ERP</text>
        ${tank(64, "Source A", "5 têtes · 30 min", 74, pr.pumpA, "sourceA")}
        ${tank(686, "Source B", "30 à 90 min", 108, pr.pumpB, "sourceB")}
        ${pipe("M169 220 V470", p.valveA, pr.pumpA)}
        ${pipe("M791 220 V470", p.valveB, pr.pumpB)}
        ${pipe("M169 470 H791", pr.supply, pr.flow)}
        ${pipe("M480 470 V548", pr.supply && p.stop, pr.flow)}
        ${wheel(169, 360, p.valveA, "valveA", "Vanne A", p.valveA ? "Ouverte" : "Fermée", p.selected === "valveA", "right")}
        ${wheel(791, 360, p.valveB, "valveB", "Vanne B", p.valveB ? "Ouverte" : "Fermée", p.selected === "valveB", "left")}
        <text x="480" y="584" text-anchor="middle" class="sub">${pr.supply ? "Au moins une source alimente le collecteur vers le poste" : "Collecteur vide · les deux vannes de source sont fermées"}</text>
      </svg>`;
  }

  window.EssorPoste = {
    html() {
      const p = poste();
      const pr = pressures(p);
      const selected = organs[p.selected] || organs.stop;
      const progress = scenarioProgress(p, pr);
      const drawing = p.view === "reseau" ? rooms(p, pr) : p.view === "sources" ? sources(p, pr) : station(p, pr);
      return `
        ${backAteliers()}
        <h2>Installation fixe d’extinction automatique</h2>
        <p class="lead">Les sources A et B alimentent le poste. L’eau traverse la vanne d’arrêt, puis le clapet, et monte vers les têtes. Cliquez un volant pour l’ouvrir ou le fermer. Un scénario demande une manœuvre précise, dans l’ordre.</p>
        <p class="status-line">${pr.status}</p>
        <div class="row scenario-list">
          ${scenarios.map((item) => `<button type="button" class="${p.scenario === item.id ? "primary" : "ghost"}" data-scenario="${item.id}">${item.title}</button>`).join("")}
          <button type="button" class="ghost" data-scenario="libre">Manœuvre libre</button>
        </div>
        ${progress ? `<p class="lead">${progress.sc.brief}</p>` : ""}
        <div class="row">
          <button type="button" class="${p.view === "sources" ? "primary" : "ghost"}" data-view="sources">Voir les sources</button>
          <button type="button" class="${p.view === "poste" ? "primary" : "ghost"}" data-view="poste">Voir le poste</button>
          <button type="button" class="${p.view === "reseau" ? "primary" : "ghost"}" data-view="reseau">Voir les locaux protégés</button>
        </div>
        <p class="scroll-hint muted">Sur petit écran, faites défiler le schéma pour voir tout le poste.</p>
        <div class="poste-board">
          <div class="poste-scroll">${drawing}</div>
          <aside class="explain">
            <p class="kicker">Organe sélectionné</p>
            <h3>${selected[0]}</h3>
            <p>${selected[1]}</p>
            <div class="row" id="posteActions"></div>
            ${progress ? `
              <p class="muted">Scénario · ${progress.done ? "réussi" : "étape " + (progress.reached + 1) + " sur " + progress.sc.steps.length}</p>
              <ol class="steps">${progress.sc.steps.map((step, i) => `<li class="${i < progress.reached ? "done" : ""}">${step[0]}</li>`).join("")}</ol>
              ${p.scenario === "tete" && !p.fireOut ? `<button type="button" class="primary" id="posteFireOut">Le foyer est déclaré éteint</button>` : ""}
            ` : `
              <p class="muted">Manœuvre guidée</p>
              <ol class="steps">
                <li>Ouvrez les sources. La source A tient cinq têtes pendant 30 minutes. La source B tient le débit maximal.</li>
                <li>Repérez la vanne d’arrêt et vérifiez qu’elle est ouverte.</li>
                <li>Ouvrez la vanne d’essai, ou une tête. Attendez la cloche.</li>
                <li>Coupez le gong. Le débit continue, seul le son s’arrête.</li>
                <li>Refermez l’essai, puis remettez le gong en service. La vanne d’arrêt reste ouverte.</li>
              </ol>
            `}
            <div class="regle">
              <p><strong>Article MS 28.</strong> En ERP, les sources d’eau sont au minimum de type unique supérieur, au sens de la NF EN 12845. L’ensemble A + B est aussi admis : A pour les cinq sprinkleurs les plus défavorisés pendant 30 minutes ; B pour le débit maximal pendant 90 minutes en HH, 60 minutes en OH, 30 minutes en LH.</p>
              <p>La maintenance ne doit pas rendre les deux pompes indisponibles en même temps. Les vannes de barrage restent signalées et accessibles aux secours.</p>
            </div>
            <button type="button" class="ghost" id="posteReset">Remettre le poste en veille</button>
          </aside>
        </div>`;
    },
    after() {
      const p = poste();
      const box = document.getElementById("posteActions");
      if (!box) return;
      const key = p.selected;
      if (key === "stop" || key === "test" || key === "drain" || key === "valveA" || key === "valveB") {
        const open = p[key];
        box.innerHTML = `<button type="button" class="primary" data-move="${key}">${open ? "Fermer" : "Ouvrir"}</button>`;
      } else if (key === "gong") {
        box.innerHTML = `<button type="button" class="primary" data-move="gong">${p.gongClosed ? "Remettre le son" : "Couper le son"}</button>`;
      } else if (key === "bell") {
        box.innerHTML = `<p class="muted">La cloche ne se manœuvre pas. Elle suit le débit et l’arrêt du gong.</p>`;
      } else if (key === "tete") {
        box.innerHTML = `<p class="muted">${p.head ? "Une tête est ouverte. Cliquez-la de nouveau pour la refermer." : "Ouvrez les locaux protégés, puis cliquez une tête."}</p>`;
      } else if (key === "sourceA" || key === "sourceB") {
        box.innerHTML = `<p class="muted">${key === "sourceA" ? (p.valveA ? "La vanne A est ouverte." : "La vanne A est fermée.") : (p.valveB ? "La vanne B est ouverte." : "La vanne B est fermée.")}</p>`;
      }
    },
    tick() {
      if (state.atelier !== "sprinkleur" || !state.poste) return;
      const before = state.poste._mark;
      const pr = pressures(state.poste);
      const progress = scenarioProgress(state.poste, pr);
      const mark = `${pr.status}|${pr.filled}|${pr.ringing}|${progress ? progress.reached : ""}`;
      if (before && before !== mark) {
        state.poste._mark = mark;
        render();
      } else state.poste._mark = mark;
    },
    click(target) {
      const scenarioBtn = target.closest("[data-scenario]");
      const view = target.closest("[data-view]");
      const head = target.closest("[data-head]");
      const move = target.closest("[data-move]");
      const pick = target.closest("[data-select]");
      if (scenarioBtn) {
        const id = scenarioBtn.dataset.scenario;
        if (id === "libre") state.poste = freshPoste();
        else {
          const sc = scenarios.find((item) => item.id === id);
          state.poste = sc.start();
          state.poste.scenario = id;
        }
        return true;
      }
      const p = poste();
      if (target.id === "posteFireOut") {
        p.fireOut = true;
        return true;
      }
      if (view && !head) {
        p.view = view.dataset.view;
        if (p.view === "reseau") p.selected = "tete";
        if (p.view === "sources" && p.selected !== "valveA" && p.selected !== "valveB" && p.selected !== "sourceA" && p.selected !== "sourceB") p.selected = "sourceA";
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
        p.selected = key;
        if (key === "valveA") p.lookedA = true;
        if (key === "valveB") p.lookedB = true;
        return true;
      }
      if (pick) {
        p.selected = pick.dataset.select;
        if (p.selected === "aval") p.lookedGauge = true;
        if (p.selected === "sourceA" || p.selected === "valveA") p.lookedA = true;
        if (p.selected === "sourceB" || p.selected === "valveB") p.lookedB = true;
        return true;
      }
      return false;
    },
  };

  function ria() {
    if (!state.ria) state.ria = freshRia();
    return state.ria;
  }

  function freshRia() {
    return { valve: false, hose: false, lance: false, obstacle: false, weak: false, selected: "coffret", scenario: null, readNumero: false, readMano: false, reported: false };
  }

  function riaPressure(r) {
    if (r.weak) return r.valve && r.lance && r.hose ? 1.8 : 2.1;
    if (!r.valve) return 4.2;
    if (r.hose && r.lance) return 3.1;
    return 3.6;
  }

  const riaOrgans = {
    coffret: ["Coffret", "Le coffret est signalé. Il ne doit pas être condamné. Article MS 15."],
    numero: ["RIA 4", "Les RIA sont numérotés en une série unique. Article MS 14."],
    robinet: ["Robinet", "Le robinet met le tuyau en eau. On l’ouvre après avoir déroulé le tuyau."],
    tuyau: ["Tuyau", "Le tuyau semi-rigide reste raccordé. On le déroule jusqu’au point à atteindre."],
    lance: ["Lance", "La lance est fermée en veille. Ouverte, robinet ouvert et tuyau déroulé, le jet sort."],
    mano: ["Manomètre", "Au RIA le plus défavorisé, la pression de fonctionnement ne doit pas être inférieure à 2,5 bar. Un manomètre permet ce contrôle. Article MS 17."],
    obstacle: ["Abords", "Un RIA encombré n’est plus utilisable. Les abords restent dégagés."],
  };

  const riaScenarios = [
    {
      id: "ronde",
      title: "Contrôle de ronde",
      brief: "Un carton est posé devant le RIA 4. Contrôlez l’accès, le numéro et la pression, sans dérouler le tuyau.",
      start() {
        const r = freshRia();
        r.obstacle = true;
        r.scenario = "ronde";
        return r;
      },
      steps: [
        ["Dégager les abords", (r) => !r.obstacle],
        ["Lire le numéro du RIA", (r) => r.readNumero],
        ["Lire le manomètre", (r) => r.readMano],
        ["Laisser le robinet fermé", (r) => !r.valve && !r.hose],
      ],
    },
    {
      id: "emploi",
      title: "Mise en œuvre",
      brief: "Feu naissant dans le couloir. Mettez le RIA en œuvre : tuyau déroulé, robinet ouvert, lance ouverte.",
      start() {
        const r = freshRia();
        r.scenario = "emploi";
        return r;
      },
      steps: [
        ["Dérouler le tuyau", (r) => r.hose],
        ["Ouvrir le robinet", (r) => r.valve],
        ["Ouvrir la lance", (r) => r.lance],
        ["Obtenir un jet, pression d’au moins 2,5 bar", (r) => r.hose && r.valve && r.lance && riaPressure(r) >= 2.5],
      ],
    },
    {
      id: "pression",
      title: "Pression insuffisante",
      brief: "Le manomètre du RIA le plus défavorisé est sous 2,5 bar. Ne déclarez pas le RIA disponible. Signalez l’anomalie.",
      start() {
        const r = freshRia();
        r.weak = true;
        r.scenario = "pression";
        return r;
      },
      steps: [
        ["Lire le manomètre", (r) => r.readMano],
        ["Constater une pression sous 2,5 bar", (r) => r.readMano && riaPressure(r) < 2.5],
        ["Signaler l’anomalie", (r) => r.reported],
      ],
    },
  ];

  function riaProgress(r) {
    const sc = riaScenarios.find((item) => item.id === r.scenario);
    if (!sc) return null;
    if (!r.stepDone) r.stepDone = 0;
    while (r.stepDone < sc.steps.length && sc.steps[r.stepDone][1](r)) r.stepDone += 1;
    return { sc, reached: r.stepDone, done: r.stepDone === sc.steps.length };
  }

  function riaDrawing(r) {
    const bar = riaPressure(r);
    const jet = r.hose && r.valve && r.lance && bar >= 2.5;
    const weakJet = r.hose && r.valve && r.lance && bar < 2.5;
    return `
      <svg class="station-svg ria-svg" viewBox="0 0 780 560" role="img" aria-label="Robinet d’incendie armé">
        <rect width="780" height="560" fill="#e7efe8"/>
        <rect x="28" y="24" width="330" height="500" rx="8" fill="#f4efe6" stroke="#6d6254" stroke-width="3"/>
        <g class="hit" data-ria="coffret">
          <rect x="44" y="40" width="298" height="34" rx="4" fill="#1f4e79"/>
          <text x="193" y="62" text-anchor="middle" class="on-dark">RIA · coffret non condamné</text>
        </g>
        <g class="hit" data-ria="numero">
          <rect x="48" y="88" width="72" height="32" rx="4" fill="#fff" stroke="#8e1d1d" stroke-width="2"/>
          <text x="84" y="110" text-anchor="middle" class="tag">RIA 4</text>
        </g>
        <text x="132" y="110" class="sub">DN 25/8</text>
        <g class="hit" data-ria="robinet" transform="translate(300 156)">
          <circle r="20" fill="#f3d2d2" stroke="#8e1d1d" stroke-width="5"/>
          <path d="M0 0 V-12 M0 0 L10 7 M0 0 L-10 7" stroke="#8e1d1d" stroke-width="3"/>
          <text y="40" text-anchor="middle" class="sub">${r.valve ? "Ouvert" : "Fermé"}</text>
        </g>
        <g class="hit" data-ria="tuyau">
          <circle cx="168" cy="248" r="62" fill="#f7f1e6" stroke="#8e1d1d" stroke-width="6"/>
          <circle cx="168" cy="248" r="46" fill="none" stroke="#1f4e79" stroke-width="10"/>
          <circle cx="168" cy="248" r="28" fill="none" stroke="#1f4e79" stroke-width="10"/>
          <circle cx="168" cy="248" r="12" fill="#8e1d1d"/>
          <text x="168" y="332" text-anchor="middle" class="sub">${r.hose ? "Tuyau déroulé" : "Dévidoir · cliquer pour dérouler"}</text>
        </g>
        ${r.hose ? `<path d="M230 248 C 360 248, 390 400, 500 408" fill="none" stroke="#1f4e79" stroke-width="10" stroke-linecap="round"/>` : ""}
        <g class="hit" data-ria="lance">
          <rect x="${r.hose ? 488 : 140}" y="${r.hose ? 400 : 348}" width="58" height="16" rx="4" fill="#8e1d1d"/>
          <text x="${r.hose ? 517 : 169}" y="${r.hose ? 436 : 384}" text-anchor="middle" class="sub">${r.lance ? "Lance ouverte" : "Lance fermée"}</text>
        </g>
        ${jet ? `<path class="spray" d="M554 408 l70 -16 M554 408 l78 0 M554 408 l70 16"/>` : ""}
        ${weakJet ? `<path class="spray" d="M554 408 l28 -6 M554 408 l32 0 M554 408 l28 6"/>` : ""}
        <g class="hit" data-ria="mano" transform="translate(650 168)">
          <circle r="52" fill="#fff" stroke="#243044" stroke-width="4"/>
          <line x1="0" y1="8" x2="0" y2="-28" stroke="#b42318" stroke-width="3" transform="rotate(${-120 + (Math.min(bar, 8) / 8) * 240})"/>
          <circle r="4" fill="#1c1915"/>
          <text y="74" text-anchor="middle" class="tag">Manomètre</text>
          <text y="92" text-anchor="middle" class="sub">${bar.toFixed(1)} bar</text>
        </g>
        ${r.obstacle ? `<g class="hit" data-ria="obstacle"><rect x="70" y="430" width="200" height="44" fill="#c4a574" stroke="#8a7355"/><text x="170" y="458" text-anchor="middle" class="sub">Carton · cliquer pour dégager</text></g>` : `<text x="193" y="500" text-anchor="middle" class="sub">Abords dégagés</text>`}
        <text x="500" y="540" text-anchor="middle" class="sub">${jet ? "Jet établi" : weakJet ? "Jet faible · pression sous 2,5 bar" : "RIA au repos"}</text>
      </svg>`;
  }

  window.EssorRia = {
    html() {
      const r = ria();
      const selected = riaOrgans[r.selected] || riaOrgans.coffret;
      const progress = riaProgress(r);
      const bar = riaPressure(r);
      return `
        ${backAteliers()}
        <h2>Robinet d’incendie armé</h2>
        <p class="lead">Le RIA est un moyen à eau, utilisable plus longtemps qu’un extincteur. Contrôlez-le en ronde, puis mettez-le en œuvre : tuyau, robinet, lance.</p>
        <p class="status-line">${bar < 2.5 ? "Pression sous 2,5 bar · RIA non disponible" : r.hose && r.valve && r.lance ? "Jet établi · " + bar.toFixed(1) + " bar" : "RIA au repos · " + bar.toFixed(1) + " bar"}</p>
        <div class="row scenario-list">
          ${riaScenarios.map((item) => `<button type="button" class="${r.scenario === item.id ? "primary" : "ghost"}" data-ria-scenario="${item.id}">${item.title}</button>`).join("")}
          <button type="button" class="ghost" data-ria-scenario="libre">Manœuvre libre</button>
        </div>
        ${progress ? `<p class="lead">${progress.sc.brief}</p>` : ""}
        <p class="scroll-hint muted">Sur petit écran, faites défiler le schéma.</p>
        <div class="poste-board">
          <div class="poste-scroll">${riaDrawing(r)}</div>
          <aside class="explain">
            <p class="kicker">Élément sélectionné</p>
            <h3>${selected[0]}</h3>
            <p>${selected[1]}</p>
            ${progress ? `
              <p class="muted">Scénario · ${progress.done ? "réussi" : "étape " + (progress.reached + 1) + " sur " + progress.sc.steps.length}</p>
              <ol class="steps">${progress.sc.steps.map((step, i) => `<li class="${i < progress.reached ? "done" : ""}">${step[0]}</li>`).join("")}</ol>
              ${r.scenario === "pression" && !r.reported ? `<button type="button" class="primary" id="riaReport">Signaler au chef d’équipe</button>` : ""}
            ` : `<p class="muted">Cliquez le tuyau pour le dérouler, le robinet pour l’ouvrir, la lance pour obtenir le jet.</p>`}
            <div class="regle">
              <p><strong>Articles MS 14 à MS 17.</strong> MS 14 : DN 19/6, DN 25/8 ou DN 33/12, numérotation en une série unique. MS 15 : placés près des locaux à protéger, toute la surface atteinte, deux jets dans un local à risque important, coffret signalé et non condamné. MS 16 : alimentation par une canalisation en pression.</p>
              <p>MS 17 : la pression de fonctionnement n’est pas inférieure à 2,5 bar au RIA le plus défavorisé. Un manomètre permet ce contrôle.</p>
            </div>
            <button type="button" class="ghost" id="riaReset">Remettre le RIA au repos</button>
          </aside>
        </div>`;
    },
    click(target) {
      const scenarioBtn = target.closest("[data-ria-scenario]");
      if (scenarioBtn) {
        const id = scenarioBtn.dataset.riaScenario;
        if (id === "libre") state.ria = freshRia();
        else state.ria = riaScenarios.find((item) => item.id === id).start();
        return true;
      }
      const r = ria();
      if (target.id === "riaReset") {
        state.ria = null;
        return true;
      }
      if (target.id === "riaReport") {
        r.reported = true;
        r.readMano = true;
        return true;
      }
      const hit = target.closest("[data-ria]");
      if (!hit) return false;
      const key = hit.dataset.ria;
      r.selected = key;
      if (key === "robinet") r.valve = !r.valve;
      if (key === "tuyau") r.hose = !r.hose;
      if (key === "lance") r.lance = !r.lance;
      if (key === "obstacle") r.obstacle = false;
      if (key === "mano") r.readMano = true;
      if (key === "numero") r.readNumero = true;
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
