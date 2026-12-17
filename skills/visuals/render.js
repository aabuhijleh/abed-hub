// Draws the frame's Mermaid diagrams, Vega-Lite charts and pin dims in frame.css colours, then fails the render when anything runs off its box, the panel is off centre, or the frame holds too many words. gh-attach shot waits on window.rendered.
window.rendered = (async () => {
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const ink = color("--ink");
  const font = color("--sans");
  const mono = color("--mono");
  const diagrams = [...document.querySelectorAll("pre.mermaid")];
  const charts = [
    ...document.querySelectorAll('script[type="application/vega-lite+json"]'),
  ];

  async function drawDiagrams() {
    const { default: mermaid } = await import(
      "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs"
    );
    const marks = [
      `classDef mark fill:${color("--was")},stroke:${ink},stroke-width:3px,color:${ink},font-weight:700`,
      `classDef good fill:${color("--good")},stroke:${ink},stroke-width:3px,color:${ink},font-weight:700`,
      `classDef now fill:${color("--now")},stroke:${ink},stroke-width:3px,color:${ink},font-weight:700`,
      `classDef hot fill:${color("--yellow")},stroke:${ink},stroke-width:3px,color:${ink},font-weight:700`,
      `classDef quiet fill:${color("--soft")},stroke:${color("--quiet")},color:${color("--quiet")},stroke-dasharray:5 4`,
    ].join("\n");
    for (const pre of diagrams) {
      const [head, ...rest] = pre.textContent.trim().split("\n");
      if (/^\s*(flowchart|graph)\b/.test(head))
        pre.textContent = [head, marks, ...rest].join("\n");
    }
    mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      fontFamily: font,
      flowchart: { curve: "linear", padding: 14 },
      sequence: { mirrorActors: false, actorMargin: 70, messageMargin: 44 },
      themeVariables: {
        fontFamily: font,
        fontSize: "16px",
        primaryColor: "#fff",
        primaryBorderColor: ink,
        primaryTextColor: ink,
        lineColor: ink,
        clusterBkg: color("--soft"),
        clusterBorder: ink,
        actorBkg: "#fff",
        actorBorder: ink,
        actorLineColor: ink,
        signalColor: ink,
        signalTextColor: ink,
        noteBkgColor: color("--yellow"),
        noteBorderColor: ink,
        edgeLabelBackground: color("--paper"),
      },
      themeCSS: `
        .node rect, .node polygon, .node circle, .node path, rect.actor { stroke-width: 2.5px !important; filter: drop-shadow(4px 4px 0 ${ink}); }
        .node rect, rect.actor { rx: 0; ry: 0; }
        .cluster rect { stroke-width: 2.5px !important; stroke-dasharray: 6 4; }
        .flowchart-link, .messageLine0, .messageLine1 { stroke-width: 2.5px !important; }
        .nodeLabel, .cluster-label, .actor, .messageText, .noteText, .edgeLabel { font-weight: 600 !important; }
        .note { stroke-width: 2.5px !important; }`,
    });
    await mermaid.run({ nodes: diagrams });
  }

  async function drawCharts() {
    const { default: embed } = await import(
      "https://cdn.jsdelivr.net/npm/vega-embed@7/+esm"
    );
    const config = {
      background: null,
      font,
      view: { stroke: null },
      axis: {
        labelFont: font,
        titleFont: font,
        labelFontSize: 13,
        titleFontSize: 13,
        titleFontWeight: 700,
        labelColor: color("--quiet"),
        titleColor: ink,
        domainColor: ink,
        domainWidth: 2,
        tickColor: ink,
        gridColor: "#eee",
      },
      axisX: { tickCount: 8, labelFlush: true },
      legend: {
        orient: "top",
        labelFont: font,
        titleFont: font,
        labelFontSize: 14,
        labelFontWeight: 700,
        labelColor: ink,
        symbolType: "square",
        symbolSize: 260,
        symbolStrokeColor: ink,
        symbolStrokeWidth: 2.5,
        symbolOpacity: 1,
      },
      title: { font, fontSize: 15, color: ink },
      range: {
        category: [
          color("--blue"),
          color("--yellow"),
          color("--pink"),
          color("--green"),
          color("--lilac"),
          color("--orange"),
        ],
      },
      line: { color: ink, strokeWidth: 3 },
      point: { color: ink, filled: true, size: 70, opacity: 1 },
      bar: { color: color("--fill"), stroke: ink, strokeWidth: 2.5 },
      arc: { color: color("--fill"), stroke: ink, strokeWidth: 2.5 },
      rule: { color: color("--was-ink"), strokeWidth: 3, strokeDash: [6, 4] },
      text: { font, fontSize: 13, fontWeight: 700, color: ink },
      axisY: { labelFont: mono, labelFontSize: 12 },
    };
    for (const script of charts) {
      const spec = JSON.parse(script.textContent);
      const host = document.createElement("div");
      host.className = "chart";
      script.replaceWith(host);
      await embed(
        host,
        {
          width: "container",
          height: 260,
          ...spec,
          config: { ...config, ...spec.config },
        },
        { actions: false, renderer: "svg" },
      );
    }
  }

  // Every element stays inside the content box of its nearest panel or stat card.
  function overflows() {
    const boxes = ".panel, .stat";
    const found = [];
    for (const el of document.querySelectorAll(".panel *")) {
      if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) continue;
      if (found.some((outer) => outer.el.contains(el))) continue;
      const box = el.parentElement.closest(boxes);
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      const b = box.getBoundingClientRect();
      const s = getComputedStyle(box);
      const left =
        b.left + parseFloat(s.borderLeftWidth) + parseFloat(s.paddingLeft);
      const right =
        b.right - parseFloat(s.borderRightWidth) - parseFloat(s.paddingRight);
      // A mark may bleed into the padding by its own inline padding.
      const slack = el.matches(".stat > mark, .stat > b") ? 8 : 1;
      const by = Math.max(r.right - right, left - r.left);
      if (by > slack) found.push({ el, box, by: Math.ceil(by) });
    }
    return found.map(({ el, box, by }) => {
      const text = el.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
      const where = box.matches(".stat") ? "its stat card" : "the panel";
      return `<${el.tagName.toLowerCase()}> "${text}" runs ${by}px past ${where}`;
    });
  }

  // shot keeps the viewport width, so a panel narrower than the page leaves the spare width on the right.
  function offCentre() {
    return [...document.querySelectorAll("body > .panel")].flatMap((panel) => {
      const r = panel.getBoundingClientRect();
      const left = Math.round(r.left);
      const right = Math.round(window.innerWidth - r.right);
      if (Math.abs(left - right) <= 4) return [];
      return `the panel is not centred: ${left}px of space on the left, ${right}px on the right. Remove the width you set on the panel or body, and pass --width to gh-attach shot for a narrower image`;
    });
  }

  // Words outside the h1, Mermaid and Vega-Lite: a label is a few words, the frame a picture.
  const MAX_WORDS = 25;
  const MAX_LABEL_WORDS = 8;
  function wordy() {
    const counts = new Map();
    let total = 0;
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (parent.closest("h1, .mermaid, .chart, script, style")) continue;
      if (!parent.checkVisibility({ visibilityProperty: true })) continue;
      const words = walker.currentNode.textContent
        .split(/\s+/)
        .filter((w) => /\p{L}/u.test(w)).length;
      if (!words) continue;
      total += words;
      let label = parent;
      while (
        label.parentElement !== document.body &&
        getComputedStyle(label).display === "inline"
      )
        label = label.parentElement;
      counts.set(label, (counts.get(label) ?? 0) + words);
    }
    const name = (el) =>
      `<${el.tagName.toLowerCase()}> "${el.textContent.trim().replace(/\s+/g, " ").slice(0, 40)}"`;
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const found = ranked
      .filter(([, n]) => n > MAX_LABEL_WORDS)
      .map(
        ([el, n]) => `${name(el)} holds ${n} words, over ${MAX_LABEL_WORDS}`,
      );
    if (total > MAX_WORDS)
      found.push(
        `the frame holds ${total} words outside the h1, over ${MAX_WORDS}; the wordiest is ${name(ranked[0][0])}`,
      );
    return found;
  }

  // One shared dim per pin, so a second ring doesn't darken the first. A before/after pair gets
  // no dim: rings of different sizes would shade the same unchanged pixels differently per side.
  function dimPins() {
    for (const pin of document.querySelectorAll(".pin")) {
      if (pin.closest(".side")) continue;
      const holes = [...pin.querySelectorAll(":scope > b")].map((b) => {
        const v = (name) => b.style.getPropertyValue(name);
        const [l, t] = [v("--x"), v("--y")];
        const r = `calc(${l} + ${v("--w")} + 8px)`;
        const d = `calc(${t} + ${v("--h")} + 8px)`;
        return `, ${l} ${t}, ${r} ${t}, ${r} ${d}, ${l} ${d}, ${l} ${t}, 0 0`;
      });
      const dim = document.createElement("i");
      dim.className = "dim";
      dim.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0${holes.join("")})`;
      pin.querySelector("img").after(dim);
    }
  }

  // A ring over most of its image marks nothing, and on a change it hides the change itself.
  function wideRings() {
    return [...document.querySelectorAll(".pin > b")].flatMap((b) => {
      const ring = b.getBoundingClientRect();
      const image = b.parentElement.getBoundingClientRect();
      const share = (ring.width * ring.height) / (image.width * image.height);
      if (share <= 0.35) return [];
      const label = b.textContent.trim() || "a ring";
      return `"${label}" covers ${Math.round(share * 100)}% of its image`;
    });
  }

  // A zoom magnifies: its crop shows at 1.5x or more the scale of the shot beside it.
  function flatZooms() {
    return [...document.querySelectorAll(".zoom > img")].flatMap((img) => {
      const shot = img
        .closest(".side, .panel")
        ?.querySelector("img.shot, .pin > img");
      if (!shot?.naturalWidth || !img.naturalWidth) return [];
      const ratio =
        img.width / img.naturalWidth / (shot.width / shot.naturalWidth);
      if (ratio >= 1.5) return [];
      return `a .zoom shows its crop at ${ratio.toFixed(1)}x the shot's scale`;
    });
  }

  // A pointer: a thin hand-drawn arrow from the margin to the changed box, never over it.
  // `<div class="point"><img ...><i data-box="x y w h">Label</i></div>`, the box in the image's own
  // pixels as change-box.sh prints it. data-from (left, right, top, bottom) picks the side the arrow
  // comes from; without it, the side with the most room.
  function drawPointers() {
    const NS = "http://www.w3.org/2000/svg";
    const found = [];
    for (const point of document.querySelectorAll(".point")) {
      const img = point.querySelector(":scope > img");
      if (!img?.naturalWidth) continue;
      const k = img.width / img.naturalWidth;
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("class", "arrows");
      svg.setAttribute("width", img.width);
      svg.setAttribute("height", img.height);
      point.append(svg);
      for (const note of point.querySelectorAll(":scope > i[data-box]")) {
        const [bx, by, bw, bh] = note.dataset.box
          .trim()
          .split(/\s+/)
          .map((n) => Number(n) * k);
        const room = {
          left: bx,
          right: img.width - bx - bw,
          top: by,
          bottom: img.height - by - bh,
        };
        const from =
          note.dataset.from ??
          Object.entries(room).sort((a, b) => b[1] - a[1])[0][0];
        const gap = 7;
        const reach = Math.min(Math.max(room[from] - 40, 36), 110);
        const cx = bx + bw / 2;
        const cy = by + bh / 2;
        const tip = {
          left: [bx - gap, cy],
          right: [bx + bw + gap, cy],
          top: [cx, by - gap],
          bottom: [cx, by + bh + gap],
        }[from];
        const tail = {
          left: [tip[0] - reach, tip[1] - reach * 0.45],
          right: [tip[0] + reach, tip[1] - reach * 0.45],
          top: [tip[0] - reach * 0.45, tip[1] - reach],
          bottom: [tip[0] - reach * 0.45, tip[1] + reach],
        }[from];
        const [dx, dy] = [tip[0] - tail[0], tip[1] - tail[1]];
        const len = Math.hypot(dx, dy);
        const bend = 0.22 * len;
        const c1 = [
          tail[0] + dx * 0.3 - (dy / len) * bend,
          tail[1] + dy * 0.3 + (dx / len) * bend,
        ];
        const c2 = [
          tail[0] + dx * 0.75 - (dy / len) * bend * 0.4,
          tail[1] + dy * 0.75 + (dx / len) * bend * 0.4,
        ];
        const angle = Math.atan2(tip[1] - c2[1], tip[0] - c2[0]);
        const head = (turn) => [
          tip[0] - 11 * Math.cos(angle + turn),
          tip[1] - 11 * Math.sin(angle + turn),
        ];
        const [h1, h2] = [head(0.5), head(-0.42)];
        const d = `M${tail} C${c1} ${c2} ${tip}` + ` M${h1} L${tip} L${h2}`;
        for (const cls of ["halo", "ink"]) {
          const path = document.createElementNS(NS, "path");
          path.setAttribute("d", d.replaceAll(",", " "));
          path.setAttribute("class", cls);
          svg.append(path);
        }
        note.classList.add(`from-${from}`);
        const side = from === "left" || from === "right";
        const w = note.offsetWidth;
        const h = note.offsetHeight;
        let left = side
          ? tail[0] - w / 2
          : from === "top" || from === "bottom"
            ? tail[0] - w - 6
            : tail[0];
        let top = side ? tail[1] - h - 4 : tail[1] - h / 2;
        if (!side && left < 0) left = tail[0] + 6;
        left = Math.min(Math.max(left, 2), img.width - w - 2);
        top = Math.min(Math.max(top, 2), img.height - h - 2);
        note.style.left = `${left}px`;
        note.style.top = `${top}px`;
        const box = {
          left: bx - 3,
          top: by - 3,
          right: bx + bw + 3,
          bottom: by + bh + 3,
        };
        const at = point.getBoundingClientRect();
        const r = note.getBoundingClientRect();
        const label = {
          left: r.left - at.left,
          top: r.top - at.top,
          right: r.right - at.left,
          bottom: r.bottom - at.top,
        };
        const hits = (a) =>
          a.left < box.right &&
          a.right > box.left &&
          a.top < box.bottom &&
          a.bottom > box.top;
        const name = `"${note.textContent.trim() || "an arrow"}"`;
        if (note.textContent.trim() && hits(label))
          found.push(`${name} covers the box it points at`);
        if (
          label.left < 0 ||
          label.top < 0 ||
          label.right > img.width ||
          label.bottom > img.height
        )
          found.push(`${name} runs off its image`);
        if (bw * bh > img.width * img.height * 0.35)
          found.push(`${name} points at a box over 35% of its image`);
      }
    }
    return found;
  }

  dimPins();
  await Promise.all([
    diagrams.length && drawDiagrams(),
    charts.length && drawCharts(),
  ]);
  await document.fonts.ready;
  const misfits = overflows();
  if (misfits.length)
    throw new Error(
      `${misfits.join("; ")}. Shorten the labels, show fewer cards or bars, or switch shape.`,
    );
  const wide = wideRings();
  if (wide.length)
    throw new Error(
      `${wide.join("; ")}. Ring only the changed box that change-box.sh prints, or show the change in a .zoom crop.`,
    );
  const pointed = drawPointers();
  if (pointed.length)
    throw new Error(
      `${pointed.join("; ")}. Point from the side with blank space (data-from), shorten the label, or crop wider.`,
    );
  const flat = flatZooms();
  if (flat.length)
    throw new Error(
      `${flat.join("; ")}, over 1.5x is needed. Crop the zoom tighter, or drop it when the shot already shows the change.`,
    );
  const skewed = offCentre();
  if (skewed.length) throw new Error(`${skewed.join("; ")}.`);
  const crowded = wordy();
  if (crowded.length)
    throw new Error(
      `${crowded.join("; ")}. Cut labels to noun phrases, drop the caption or notes, and leave prose to the post.`,
    );
  // gh-attach shot writes this into the PNG's Title, so a checker can tell a frame from a raw shot.
  window.claim = (document.querySelector("h1")?.textContent ?? "")
    .trim()
    .replace(/\s+/g, " ");
})();
