// Wires the 404 page together.
import {
  TRACKS, PIECES, DAMAGED_STEP, ROUTES,
  address, buildChain, buildLetter, fileName, junkFor, portrait, readablePath, suggest,
} from "./lib.js";
import { createPlatter } from "./platter.js";
import { createSound } from "./sound.js";
import { applyLanguage } from "./i18n.js";
import { rescued, remember, forgetAll } from "./store.js";
import "./offline.js";

const $ = (id) => document.getElementById(id);

const path = readablePath(location.pathname);
const chain = buildChain(location.pathname);
const letter = buildLetter(path);
const guess = suggest(path);
const sound = createSound();
const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

let step = 0; // number of pieces recovered
let misses = 0;
let autoTimer = 0;

/* ---- The way out comes first ---- */

$("path").textContent = path;

if (guess) {
  $("suggestion-link").href = guess.path;
  $("suggestion-link").textContent = guess.label;
  $("suggestion").hidden = false;
}

if (history.length > 1) {
  $("back").hidden = false;
  $("back").addEventListener("click", () => history.back());
}

const languages = document.querySelector(".languages");
languages.hidden = false;
languages.addEventListener("click", (event) => {
  const choice = event.target.closest("button[data-lang]");
  if (!choice) return;
  applyLanguage($("escape"), choice.dataset.lang);
  for (const button of languages.children) {
    button.setAttribute("aria-pressed", String(button === choice));
  }
});

$("sound").hidden = false;
$("sound").addEventListener("click", () => {
  const on = sound.toggle();
  $("sound").setAttribute("aria-pressed", String(on));
  $("sound").textContent = `Sound: ${on ? "on" : "off"}`;
});

/* ---- The disk ---- */

$("drive").hidden = false;
const platter = createPlatter($("platter"), {
  onRead: (spot) => { stopAuto(); read(spot); },
  onHub: () => say("Boot sector. It says: “If found, please return to /”. Also, try typing the word park."),
  reducedMotion: () => motionQuery.matches,
});

function say(message, tone = "info") {
  $("task").textContent = message;
  $("task").dataset.tone = tone;
}

/** The instruction for finding the next piece. */
function pointer() {
  const next = chain[step];
  if (step === 0) return `The directory says piece 1 is at ${address(next)}.`;
  if (step === DAMAGED_STEP) {
    return `The next pointer is scratched: “?${next.number}”. The ring letter is gone. Try ${TRACKS.map((t) => t + next.number).join(", ")}.`;
  }
  return `Next piece: ${address(next)}.`;
}

function drawSlots() {
  $("slots").replaceChildren(
    ...chain.map((spot, i) => {
      const item = document.createElement("li");
      const found = i < step;
      item.textContent = found ? address(spot) : "?";
      item.classList.toggle("filled", found);
      item.setAttribute("aria-label", `Piece ${i + 1}: ${found ? "recovered" : "missing"}`);
      return item;
    }),
  );
}

function read(spot) {
  platter.read(spot);
  sound.seek();
  const index = chain.findIndex((s) => s.track === spot.track && s.number === spot.number);

  if (step < PIECES && index === step) {
    platter.mark(spot, "found", `piece ${index + 1} recovered`);
    step += 1;
    misses = 0;
    platter.progress(step);
    drawSlots();
    if (step === PIECES) return finish();
    sound.found();
    say(`Piece ${step}: ${letter[step - 1]} ${pointer()}`);
  } else if (index >= 0 && index < step) {
    say(`Piece ${index + 1} again: ${letter[index]}${step < PIECES ? ` ${pointer()}` : ""}`);
  } else if (index > step) {
    sound.miss();
    say(`${address(spot)} holds a later piece. They only open in order. ${pointer()}`, "miss");
  } else {
    sound.miss();
    misses += 1;
    platter.mark(spot, "empty", "no piece here");
    say(`${address(spot)} holds ${junkFor(path, spot)}. Not your file.${step < PIECES ? ` ${pointer()}` : ""}`, "miss");
    // After three wrong reads, outline the right sector.
    if (misses >= 3 && step < PIECES) platter.mark(chain[step], "hint", "the next piece is here");
  }
}

function finish() {
  stopAuto();
  const seenBefore = rescued().includes(path);
  remember(path);
  sound.complete();
  platter.celebrate();
  say(seenBefore
    ? "File recovered. You have rescued this one before, and it remembers you."
    : "File recovered. Its note is below the disk.");
  $("auto").hidden = true;
  $("restart").hidden = false;
  showReport();
  showDrawer();
  $("report").focus({ preventScroll: true });
  $("report").scrollIntoView({ block: "nearest", behavior: motionQuery.matches ? "auto" : "smooth" });
}

function showReport() {
  const route = guess ?? ROUTES[0];
  $("report-title").textContent = `${fileName(path)}.htm`;
  $("letter").replaceChildren(
    ...letter.map((line) => Object.assign(document.createElement("p"), { textContent: line })),
  );
  $("report-link").href = route.path;
  $("report-link").textContent = route.label;
  $("report").hidden = false;

  const ink = $("portrait").getContext("2d");
  portrait(path).forEach((row, y) => row.forEach((dark, x) => {
    ink.fillStyle = dark ? "#06201c" : "#efbd52";
    ink.fillRect(x, y, 1, 1);
  }));
}

function showDrawer() {
  const list = rescued();
  $("drawer").hidden = list.length === 0;
  $("drawer-note").textContent = list.length >= 3
    ? "Three or more rescues. As far as this disk is concerned, you are the technician now."
    : "Kept in this browser only. Every broken address scatters differently.";
  $("rescued").replaceChildren(
    ...list.map((item) => {
      const link = Object.assign(document.createElement("a"), {
        href: item.split("/").map(encodeURIComponent).join("/").replace(/^\/+/, "/"),
        textContent: item,
      });
      const row = document.createElement("li");
      row.append(link);
      return row;
    }),
  );
}

function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = 0;
  $("auto").disabled = false;
}

function recoverAutomatically() {
  $("auto").disabled = true;
  const pause = motionQuery.matches ? 0 : 900;
  const next = () => {
    read(chain[step]);
    if (step >= PIECES) return;
    if (pause) autoTimer = setTimeout(next, pause);
    else next();
  };
  next();
}

function restart() {
  stopAuto();
  step = 0;
  misses = 0;
  platter.reset();
  platter.progress(0);
  drawSlots();
  say(pointer());
  $("report").hidden = true;
  $("restart").hidden = true;
  $("auto").hidden = false;
  $("copy-status").textContent = "";
  $("auto").focus();
}

$("auto").addEventListener("click", recoverAutomatically);
$("restart").addEventListener("click", restart);
$("forget").addEventListener("click", () => { forgetAll(); showDrawer(); });

$("copy").addEventListener("click", async () => {
  const text = [`I recovered ${fileName(path)}.htm from ${location.href}`, ...letter].join("\n");
  try {
    await navigator.clipboard.writeText(text);
    $("copy-status").textContent = "Recovery report copied.";
  } catch {
    $("copy-status").textContent = "Copying is blocked here. Select the text above instead.";
  }
});

// Secret: typing "park" parks the drive heads.
let typed = "";
document.addEventListener("keydown", (event) => {
  if (event.key.length !== 1 || event.ctrlKey || event.metaKey) return;
  typed = (typed + event.key.toLowerCase()).slice(-4);
  if (typed === "park") {
    stopAuto();
    platter.park();
    say("Heads parked. It is now safe to carry this page across the room.");
  }
});

drawSlots();
say(pointer());
showDrawer();
console.info("Lost Cluster: technicians poke the spindle.");
