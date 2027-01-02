const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const repoPath = require("node:path").join(__dirname, "..");

const runtimeSource = fs.readFileSync(
  require("node:path").join(repoPath, "katarina-unified-runtime.js"),
  "utf8"
);
const generationSource = fs.readFileSync(
  require("node:path").join(repoPath, "katarina-generation-skills.js"),
  "utf8"
);
const cloudSource = fs.readFileSync(
  require("node:path").join(repoPath, "katarina-free-cloud.js"),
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

test("prefers authenticated backend chat when the Katarina session is ready", async () => {
  const calls = [];
  const window = {
    KatarinaAgent: { tools: new Map(), memory: [] },
    KATARINA_AUTH: {
      isReady: () => true,
      chat: async (message, history) => { calls.push(["server", message, history.length]); return { reply: "SERVER:" + message }; }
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

test("loads image generation and escapes prompt text before returning HTML", () => {
  const window = {};
  vm.runInNewContext(generationSource, { window, document: {}, console });
  const result = window.KatarinaGeneration.generateImage(`"><img src=x onerror="alert(1)"> & '`);

  assert.equal(result.type, "image");
  assert.match(result.url, /^https:\/\/image\.pollinations\.ai\/prompt\//);
  assert.match(result.html, /&quot;&gt;&lt;img/);
  assert.match(result.html, /&amp; &#39;/);
  assert.doesNotMatch(result.html, /onerror="alert/);
});

test("loads the memory runtime before skills that depend on it", () => {
  const html = fs.readFileSync(require("node:path").join(repoPath, "index.html"), "utf8");
  const memoryScript = html.indexOf('<script src="./katarina-memory.js?v=3"></script>');
  const dependentSkill = html.indexOf('<script src="katarina-memory-learning.js"></script>');

  assert.notEqual(memoryScript, -1);
  assert.notEqual(dependentSkill, -1);
  assert.ok(memoryScript < dependentSkill);
  assert.doesNotMatch(html, /katarina-memory\.js\?v=3[^>]*\bdefer\b/);
});

test("registered tools do not silently override another module's implementation", () => {
  const toolNames = new Set();
  for (const file of fs.readdirSync(repoPath).filter(name => /^katarina-.*\.js$/.test(name))) {
    const source = fs.readFileSync(require("node:path").join(repoPath, file), "utf8");
    for (const [, name] of source.matchAll(/registerTool\(\s*["']([^"']+)["']/g)) {
      assert.equal(toolNames.has(name), false, `duplicate tool registration: ${name} in ${file}`);
      toolNames.add(name);
    }
  }
});

test("sends a cloud request to the selected provider and surfaces HTTP errors", async () => {
  const calls = [];
  const values = new Map([["katarina-free-keys-v1", JSON.stringify({ groq: "test-key" })]]);
  const window = {};
  const document = { readyState: "loading", addEventListener() {} };
  const fetch = async (url, options) => {
    calls.push({ url, options });
    return {
      ok: false,
      status: 401,
      text: async () => "invalid key"
    };
  };
  vm.runInNewContext(cloudSource, {
    window,
    document,
    localStorage: {
      getItem: key => values.get(key) || null,
      setItem: (key, value) => values.set(key, value)
    },
    fetch,
    console
  });

  await assert.rejects(
    window.KatarinaFreeCloud.callLLM("groq", [{ role: "user", content: "test" }]),
    /401 invalid key/
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.groq.com/openai/v1/chat/completions");
  assert.equal(calls[0].options.headers.Authorization, "Bearer test-key");
});


test("server chat readiness is independent from optional memory and reports chat availability accurately", () => {
  const source = fs.readFileSync(
    require("node:path").join(repoPath, "katarina-memory.js"),
    "utf8"
  );
  assert.match(source, /data\.spaces\.includes\("katarina"\)/);
  assert.match(source, /isReady:\s*\(\)\s*=>\s*!!session\?\.access_token\s*&&\s*assistantSpaceReady/);
  assert.match(source, /Серверный чат Катарины сейчас недоступен или не включён/);
  assert.doesNotMatch(source, /Защищённая память Катарины ещё не подключена на сервере/);
});
