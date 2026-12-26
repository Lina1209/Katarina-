import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../../", import.meta.url);

test("Katarina app inline JavaScript parses", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const match = html.match(/<script>([\s\S]*?)<\/script>/i);
  assert.ok(match, "inline app script must exist");
  assert.doesNotThrow(() => new Function(match[1]));
});

test("Katarina memory and history module parses", async () => {
  const source = await readFile(new URL("katarina-memory.js", root), "utf8");
  assert.doesNotThrow(() => new Function(source));
  assert.match(source, /if \(!historyEnabled \|\| !supabase/);
});

test("canonical Kati avatar keeps stable identity and clothing-only variants", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /aria-label="Кати из PWA Studio"/);
  for (const outfit of ["purple", "night", "atelier"]) {
    assert.match(html, new RegExp('data-outfit="' + outfit + '"'));
  }
  assert.match(html, /AVATAR_OUTFIT_KEY/);
});

test("cloud history is opt-in and excludes attachment payloads", async () => {
  const source = await readFile(new URL("katarina-memory.js", root), "utf8");
  assert.match(source, /historyEnabled = data\?\.enabled === true/);
  assert.match(source, /if \(!historyEnabled \|\| !supabase \|\| !session/);
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /Вложения и файлы не копируются/);
});

test("cloud AI chat is explicit opt-in and requires sign-in", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  const memory = await readFile(new URL("katarina-memory.js", root), "utf8");
  assert.match(html, /id="cloudAiEnabled" type="checkbox"/);
  assert.doesNotMatch(html.match(/<input id="cloudAiEnabled"[^>]*>/)?.[0] || "", /checked/);
  assert.match(html, /window\.KATARINA_AUTH\.chat\(text, history\)/);
  assert.match(html, /window\.KATARINA_AUTH\?\.isSignedIn\?\.\(\)/);
  assert.match(memory, /async chat\(message, history = \[\]\) \{\s*if \(!this\.isSignedIn\(\)\)/);
});

test("cloud AI refuses attachment requests before sending extracted file text", async () => {
  const html = await readFile(new URL("index.html", root), "utf8");
  assert.match(html, /if \(attached\.length\) \{\s*throw new Error\('Облачный ИИ пока не обрабатывает вложения/);
  assert.match(html, /Вложения не передаются: запрос с файлом будет остановлен/);
});
