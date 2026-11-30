// Remembers rescued files in this browser only. Nothing is sent anywhere.

const KEY = "lost-cluster:rescued";
let memory = []; // used when storage is blocked

export function rescued() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item) => typeof item === "string") : [];
  } catch {
    return memory;
  }
}

export function remember(path) {
  memory = [path, ...rescued().filter((item) => item !== path)].slice(0, 8);
  save(memory);
}

export function forgetAll() {
  memory = [];
  save(memory);
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private windows may refuse storage; the page still works.
  }
}
