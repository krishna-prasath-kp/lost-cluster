import test from "node:test";
import assert from "node:assert/strict";
import { PIECES, address, buildChain, buildLetter, fileName, portrait, readablePath, suggest } from "../public/assets/lib.js";

test("the same address always scatters the same way", () => {
  assert.deepEqual(buildChain("/ghost"), buildChain("/ghost"));
  assert.notDeepEqual(buildChain("/ghost"), buildChain("/deep/lost/page"));
});

test("pieces never share a clock number, so the damaged pointer is solvable", () => {
  for (let i = 0; i < 500; i++) {
    const chain = buildChain(`/missing-${i}`);
    assert.equal(chain.length, PIECES);
    assert.equal(new Set(chain.map((spot) => spot.number)).size, PIECES);
    assert.ok(chain.every((spot) => /^[ABC]([1-9]|1[0-2])$/.test(address(spot))));
  }
});

test("typos lead to real pages and nonsense does not", () => {
  assert.equal(suggest("/abuot").path, "/about/");
  assert.equal(suggest("/old/blog").path, "/log/");
  assert.equal(suggest("/hom").path, "/");
  assert.equal(suggest("/qzxv"), null);
  assert.equal(suggest("/ghost"), null);
});

test("odd addresses are displayed safely", () => {
  assert.equal(readablePath("/%E0%A4%A"), "/%E0%A4%A");
  assert.equal(readablePath("/a%20b"), "/a b");
  assert.ok(readablePath(`/${"x".repeat(300)}`).length <= 80);
  assert.equal(fileName("/"), "untitled");
  assert.equal(fileName("/a/page.html"), "page");
});

test("every file gets a five-line note and a mirrored portrait", () => {
  assert.equal(buildLetter("/ghost").length, PIECES);
  const face = portrait("/ghost");
  assert.equal(face.length, 9);
  assert.ok(face.every((row) => row.join() === [...row].reverse().join()));
});
