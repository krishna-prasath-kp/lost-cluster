// Draws the disk platter as SVG and handles pointer and keyboard input.
import { TRACKS, SECTORS, address } from "./lib.js";

const SVG = "http://www.w3.org/2000/svg";
const CENTRE = 200;
const RINGS = [[142, 192], [100, 142], [60, 100]]; // [inner, outer] radius for A, B, C
const PARKED = { x: 352, y: 372 };
const PIVOT = { x: 378, y: 378 };

function element(name, attributes = {}, parent) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  parent?.append(node);
  return node;
}

/** Clock positions: 12 is at the top and each number is 30 degrees further. */
function point(radius, degrees) {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return { x: CENTRE + radius * Math.cos(radians), y: CENTRE + radius * Math.sin(radians) };
}

function wedge(inner, outer, from, to) {
  const a = point(outer, from);
  const b = point(outer, to);
  const c = point(inner, to);
  const d = point(inner, from);
  return `M${a.x} ${a.y}A${outer} ${outer} 0 0 1 ${b.x} ${b.y}L${c.x} ${c.y}A${inner} ${inner} 0 0 0 ${d.x} ${d.y}Z`;
}

const centreOf = ({ track, number }) => point((RINGS[track][0] + RINGS[track][1]) / 2, number * 30);

export function createPlatter(svg, { onRead, onHub, reducedMotion }) {
  const key = (spot) => address(spot);
  const sectors = new Map();

  element("circle", { class: "disc", cx: CENTRE, cy: CENTRE, r: 195 }, svg);
  // A single bright arc that turns while the disk is reading.
  element("path", { class: "sheen", d: "M200 74A126 126 0 0 1 309 137" }, svg);

  TRACKS.forEach((_, track) => {
    for (let number = 1; number <= SECTORS; number++) {
      const spot = { track, number };
      const [inner, outer] = RINGS[track];
      const path = element("path", {
        class: "sector",
        d: wedge(inner, outer, number * 30 - 15, number * 30 + 15),
        role: "button",
        tabindex: "-1",
        "aria-label": `Sector ${key(spot)}, not read`,
        "data-address": key(spot),
      }, svg);
      const middle = centreOf(spot);
      element("text", { class: "label", x: middle.x, y: middle.y, "aria-hidden": "true" }, svg)
        .textContent = key(spot);
      sectors.set(key(spot), { spot, path });

      path.addEventListener("click", () => { moveTo(spot, false); onRead(spot); });
      path.addEventListener("focus", () => showFocus(path));
      path.addEventListener("blur", () => showFocus(null));
      path.addEventListener("keydown", (event) => handleKey(event, spot));
    }
  });

  const ringOuter = element("path", { class: "focus-ring" }, svg);
  const ringInner = element("path", { class: "focus-ring inner" }, svg);

  const hub = element("g", { class: "hub-button" }, svg);
  const hubCircle = element("circle", {
    class: "hub", cx: CENTRE, cy: CENTRE, r: 46, role: "button", tabindex: "0",
    "aria-label": "0 / 5 pieces, spindle hub",
  }, hub);
  const hubText = element("text", { class: "hub-text", x: CENTRE, y: CENTRE, "aria-hidden": "true" }, hub);
  hubText.textContent = "0 / 5";
  hubCircle.addEventListener("click", onHub);
  hubCircle.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onHub(); }
  });

  const arm = element("line", { class: "arm", x1: PIVOT.x, y1: PIVOT.y, x2: PARKED.x, y2: PARKED.y }, svg);
  const head = element("circle", { class: "head", r: 19, cx: PARKED.x, cy: PARKED.y }, svg);
  element("circle", { class: "pivot", cx: PIVOT.x, cy: PIVOT.y, r: 13 }, svg);

  let current = { track: 0, number: 12 };
  let headAt = PARKED;
  let frame = 0;
  sectors.get(key(current)).path.setAttribute("tabindex", "0");

  function showFocus(path) {
    const d = path?.matches(":focus-visible") ? path.getAttribute("d") : "";
    ringOuter.setAttribute("d", d);
    ringInner.setAttribute("d", d);
  }

  /** Keeps one sector in the tab order (roving tabindex). */
  function moveTo(spot, focus = true) {
    sectors.get(key(current)).path.setAttribute("tabindex", "-1");
    current = spot;
    const { path } = sectors.get(key(spot));
    path.setAttribute("tabindex", "0");
    if (focus) path.focus();
  }

  function handleKey(event, { track, number }) {
    const wrap = (n) => ((n - 1 + SECTORS) % SECTORS) + 1;
    const moves = {
      ArrowRight: { track, number: wrap(number + 1) },
      ArrowLeft: { track, number: wrap(number - 1) },
      ArrowUp: { track: Math.max(track - 1, 0), number },
      ArrowDown: { track: Math.min(track + 1, TRACKS.length - 1), number },
    };
    if (moves[event.key]) {
      event.preventDefault();
      moveTo(moves[event.key]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRead({ track, number });
    }
  }

  function placeHead({ x, y }) {
    headAt = { x, y };
    arm.setAttribute("x2", x);
    arm.setAttribute("y2", y);
    head.setAttribute("cx", x);
    head.setAttribute("cy", y);
  }

  function swingHead(target) {
    cancelAnimationFrame(frame);
    if (reducedMotion()) return placeHead(target);
    const from = headAt;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min((now - start) / 320, 1);
      const eased = 1 - (1 - t) ** 3;
      placeHead({ x: from.x + (target.x - from.x) * eased, y: from.y + (target.y - from.y) * eased });
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function restartAnimation(name) {
    svg.classList.remove("reading", "complete");
    svg.getBoundingClientRect(); // force a reflow so the animation replays
    svg.classList.add(name);
  }

  return {
    read(spot) {
      swingHead(centreOf(spot));
      restartAnimation("reading");
    },
    park() { swingHead(PARKED); },
    mark(spot, state, description) {
      const { path } = sectors.get(key(spot));
      path.classList.remove("empty", "found", "hint");
      path.classList.add(state);
      path.setAttribute("aria-label", `Sector ${key(spot)}, ${description}`);
    },
    progress(count) {
      hubText.textContent = `${count} / 5`;
      hubCircle.setAttribute("aria-label", `${count} / 5 pieces, spindle hub`);
    },
    celebrate() { restartAnimation("complete"); },
    reset() {
      for (const { spot, path } of sectors.values()) {
        path.classList.remove("empty", "found", "hint");
        path.setAttribute("aria-label", `Sector ${key(spot)}, not read`);
      }
      svg.classList.remove("reading", "complete");
      swingHead(PARKED);
    },
  };
}
