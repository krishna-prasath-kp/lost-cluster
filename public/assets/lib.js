// Pure logic: no DOM access, so it can be unit tested with Node.

export const TRACKS = ["A", "B", "C"]; // outer ring to inner ring
export const SECTORS = 12;
export const PIECES = 5;
export const DAMAGED_STEP = 3; // the 4th piece has a scratched pointer

/** Pages that really exist on this site, with words people use for them. */
export const ROUTES = [
  { path: "/", label: "the home page", words: ["home", "index", "main", "start"] },
  { path: "/about/", label: "About this drive", words: ["about", "info", "help", "faq", "contact", "team"] },
  { path: "/log/", label: "the technician’s log", words: ["log", "logs", "blog", "news", "journal", "diary", "posts"] },
];

/** FNV-1a hash: the same address always scatters the same way. */
export function hash(text) {
  let value = 0x811c9dc5;
  for (const char of text) {
    value ^= char.codePointAt(0);
    value = Math.imul(value, 0x01000193);
  }
  return value >>> 0;
}

/** Small seeded random generator (mulberry32). Returns numbers in [0, 1). */
export function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Where the five pieces live. Every piece gets its own clock position, so the
 * scratched pointer ("ring unknown, number 7") has exactly one right answer.
 */
export function buildChain(path) {
  const random = seeded(hash(path));
  const numbers = shuffle([...Array(SECTORS)].map((_, i) => i + 1), random);
  return numbers.slice(0, PIECES).map((number) => ({
    track: Math.floor(random() * TRACKS.length),
    number,
  }));
}

export const address = ({ track, number }) => `${TRACKS[track]}${number}`;

/** Decode a URL path for display, tolerating broken percent-encoding. */
export function readablePath(pathname) {
  let text = pathname;
  try {
    text = decodeURIComponent(pathname);
  } catch {
    // Keep the raw text if it is not valid encoding.
  }
  // Strip control and direction-override characters.
  text = text.replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g, "");
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

/** A friendly file name taken from the last part of the address. */
export function fileName(path) {
  const last = path.split("/").filter(Boolean).pop() ?? "untitled";
  return last.replace(/\.[a-z0-9]{1,5}$/i, "").slice(0, 40) || "untitled";
}

/** Edit distance that counts a swapped pair of letters as one mistake. */
export function distance(a, b) {
  const rows = [...Array(a.length + 1)].map((_, i) => [i]);
  for (let j = 1; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

/** Guess which real page the visitor wanted, or null if nothing is close. */
export function suggest(path) {
  const parts = path
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((part) => part.length > 2 && !["html", "htm", "php"].includes(part));
  let best = null;
  // Later parts of a path are usually the most specific, so check them first.
  for (const part of parts.reverse()) {
    for (const route of ROUTES) {
      for (const word of route.words) {
        const score = distance(part, word);
        const allowed = word.length <= 3 ? 0 : word.length <= 5 ? 1 : 2;
        if (score <= allowed && (!best || score < best.score)) best = { route, score };
      }
    }
  }
  return best ? best.route : null;
}

const LINES = [
  [
    (name) => `I was going to be a page called “${name}”.`,
    (name) => `My name is “${name}”. I think. The label got wet.`,
    (name) => `You asked for “${name}”. Nobody has asked for me before.`,
    (name) => `“${name}” is what they would have saved me as.`,
  ],
  [
    () => "Someone typed my address before anyone wrote me.",
    () => "I was on somebody’s to-do list, right under “fix later”.",
    () => "A link still points at me. It has not heard the news.",
    () => "I may have moved. If so, nobody left me the new address.",
  ],
  [
    () => "Since then I have lived between a holiday photo and half a spreadsheet.",
    () => "It is quiet down here. The cooling fan tells the same story all night.",
    () => "I kept your seat warm. It is sector-shaped.",
    () => "I practised loading, in case anyone came.",
  ],
  [
    () => "I have no content to give you, only these five pieces.",
    () => "You put me back together anyway. That was kind.",
    () => "For one whole minute, I have been a real file.",
    () => "Please do not defragment me. I like my shape.",
  ],
  [
    () => "The way home is below. Go on, it is a good page.",
    () => "Take the link below. It leads somewhere that exists.",
    () => "I will hold the disk still while you leave.",
    () => "If anyone else gets lost here, I will tell them you made it out.",
  ],
];

/** The missing file's note: one line per recovered piece. */
export function buildLetter(path) {
  const random = seeded(hash(`letter:${path}`));
  const name = fileName(path);
  return LINES.map((options) => options[Math.floor(random() * options.length)](name));
}

const JUNK = [
  "half of a cat photo",
  "a weather report from a Tuesday",
  "forty copies of the word “final”",
  "someone’s unsent email draft",
  "a high score nobody beat",
  "the left channel of a ringtone",
  "a folder named “New Folder (7)”",
  "only zeroes, neatly stacked",
  "a bookmark to another missing page",
];

export function junkFor(path, spot) {
  return JUNK[hash(`${path}:${address(spot)}`) % JUNK.length];
}

/** A mirrored 9x9 bitmap, unique to the address. 1 means a dark pixel. */
export function portrait(path) {
  const random = seeded(hash(`face:${path}`));
  return [...Array(9)].map(() => {
    const half = [...Array(5)].map(() => (random() > 0.52 ? 1 : 0));
    return [...half, ...half.slice(0, 4).reverse()];
  });
}
