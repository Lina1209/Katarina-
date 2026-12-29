const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const runtimeSource = fs.readFileSync(
  require("node:path").join(__dirname, "..", "katarina-unified-runtime.js"),
  "utf8"
);

function createRuntime({ modelEnabled = false, modelReply = async (text) => "MODEL:" + text } = {}) {
  const calls = [];
  const tools = new Map([
    ["summarize", { fn: (text) => { calls.push(["summarize", text]); return "SUMMARY:" + text; } }],
    ["extractKeywords", { fn: (text) => { calls.push(["extractKeywords", text]); return "KEYWORDS:" + text; } }],
    ["analyzeText", { fn: (text) => { calls.push(["analyzeText", text]); return "ANALYSIS:" + text; } }],
    ["generatePrompt", { fn: (text) => { calls.push(["generatePrompt", text]); return "PROMPT:" + text; } }],
    ["modelStatus", { fn: () => "MODEL STATUS" }],
    ["smartCodeScan", { fn: (text) => { calls.push(["smartCodeScan", text]); return "SCAN:" + text; } }],
    ["suggestRefactor", { fn: (text) => { calls.push(["suggestRefactor", text]); return "REFACTOR:" + text; } }]
  ]);
  const window = {
    KatarinaAgent: { tools, memory: [] },
    freeLocalReply: (text) => "FALLBACK:" + text,
    getLocalModelReply: async (text) => { calls.push(["model", text]); return modelReply(text); }
  };
  const document = { getElementById: () => ({ checked: modelEnabled }) };
  vm.runInNewContext(runtimeSource, { window, document, console });
  return { runtime: window.KatarinaRuntime, calls };
}

test("distinguishes image creation from prompt writing", () => {
  const { runtime } = createRuntime();
  assert.equal(runtime.classify("Создай изображение девушки зимой"), "image-generation");
  assert.equal(runtime.classify("Сгенерируй промпт для зимнего пейзажа"), "prompt-gen");
});

test("does not pretend that image generation or web search is connected", async () => {
  const { runtime } = createRuntime();
  const image = await runtime.respond("Нарисуй зимний лес");
  const search = await runtime.respond("Найди в интернете последние новости");
  assert.match(image, /сервис генерации изображений ещё не подключён/i);
  assert.match(search, /универсальный веб-поиск пока не подключён/i);
});

test("prefers the authenticated server AI backend when ready", async () => {
  const { runtime, calls } = createRuntime({ modelEnabled: true });
  const history = [];
  const window = {
    KatarinaAgent: { tools: new Map(), memory: [] },
    KATARINA_AUTH: {
      isReady: () => true,
      chat: async (message, prior) => {
        calls.push(["server", message, prior.length]);
        return { reply: "SERVER:" + message, provider: "deepseek" };
      }
    },
    getLocalModelReply: async (message) => { calls.push(["local", message]); return "LOCAL:" + message; },
    freeLocalReply: (message) => "FALLBACK:" + message
  };
  const document = { getElementById: () => ({ checked: true }) };
  vm.runInNewContext(runtimeSource, { window, document, console });
  const answer = await window.KatarinaRuntime.respond("Привет, Катарина");
  assert.match(answer, /^SERVER:/);
  assert.equal(calls[0][0], "server");
  assert.equal(calls.some(([name]) => name === "local"), false);
});

test("uses a registered local tool when the model is disabled", async () => {
  const { runtime, calls } = createRuntime();
  const result = await runtime.respond("Суммируй этот текст: альфа. бета.");
  assert.match(result, /^SUMMARY:/);
  assert.equal(calls[0][0], "summarize");
});

test("uses the local language model for translation when enabled", async () => {
  const { runtime, calls } = createRuntime({ modelEnabled: true });
  const result = await runtime.respond("Переведи на английский: Добрый день");
  assert.match(result, /^MODEL:/);
  assert.equal(calls[0][0], "model");
});

test("does not run code scanning on a plain request without source code", async () => {
  const { runtime, calls } = createRuntime({ modelEnabled: true });
  await runtime.respond("Проверь код моего проекта");
  assert.equal(calls.some(([name]) => name === "smartCodeScan"), false);
});

test("routes a supplied code sample to the code scanner in local fallback mode", async () => {
  const { runtime, calls } = createRuntime();
  const result = await runtime.respond("Проверь код: ```const answer = 42;```");
  assert.match(result, /^SCAN:/);
  assert.equal(calls[0][0], "smartCodeScan");
});
