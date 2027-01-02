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

function makeElement(tag) {
  return {
    tagName: tag.toUpperCase(),
    children: [],
    style: {},
    dataset: {},
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); },
    setAttribute() {}
  };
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

test("routes image/video prompts to generation but keeps prompt-writing requests in chat", () => {
  const window = {};
  const document = { readyState: "loading", addEventListener() {} };
  vm.runInNewContext(generationSource, { window, document, console });
  const classify = window.KatarinaGeneration.classifyRequest;

  assert.equal(classify("Нарисуй зимний лес"), "image");
  assert.equal(classify("Сгенерируй изображение по промпту: девушка в саду"), "image");
  assert.equal(classify("Промпт: девушка в саду, кинематографичный свет"), "image");
  assert.equal(classify("Сделай короткую анимацию: лодка плывёт по реке"), "video");
  assert.equal(classify("Промпт для видео: полёт над городом"), "video");
  assert.equal(classify("Напиши промпт для картинки зимнего леса"), null);
  assert.equal(window.KatarinaGeneration.extractPrompt("Создай изображение по промпту: девушка в саду"), "девушка в саду");
  assert.equal(window.KatarinaGeneration.extractPrompt("Промпт для видео: полёт над городом"), "полёт над городом");
  assert.equal(window.KatarinaGeneration.extractPrompt("Сделай короткую анимацию: лодка на реке"), "лодка на реке");
});

test("calls the user's Cloudflare Workers AI token and decodes the returned image", async () => {
  const calls = [];
  const accountId = "0123456789abcdef0123456789abcdef";
  const window = {};
  const document = {
    readyState: "loading",
    addEventListener() {},
    getElementById() { return null; }
  };
  const imageBase64 = Buffer.from("test-image-bytes").toString("base64");
  vm.runInNewContext(generationSource, {
    window,
    document,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => ({ success: true, result: { image: imageBase64 } }) };
    },
    Blob,
    Uint8Array,
    atob,
    console
  });

  assert.equal(window.KatarinaGeneration.configure(accountId, "user-scoped-token", true), true);
  const result = await window.KatarinaGeneration.generateImage("зимний лес");
  assert.equal(result.type, "image/png");
  assert.equal(result.size, Buffer.byteLength("test-image-bytes"));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`);
  assert.equal(calls[0].options.headers.Authorization, "Bearer user-scoped-token");
  assert.deepEqual(JSON.parse(calls[0].options.body), { prompt: "зимний лес", steps: 4 });
});

test("refuses image generation until billing consent is checked", async () => {
  let fetchCalls = 0;
  const window = {};
  const document = {
    readyState: "loading",
    addEventListener() {},
    getElementById() { return null; }
  };
  vm.runInNewContext(generationSource, {
    window,
    document,
    fetch: async () => { fetchCalls++; throw new Error("should not be called"); },
    Blob,
    Uint8Array,
    atob,
    console
  });

  assert.equal(window.KatarinaGeneration.configure("0123456789abcdef0123456789abcdef", "user-scoped-token", false), false);
  await assert.rejects(window.KatarinaGeneration.generateImage("зимний лес"), /подтверди условия тарифа/i);
  assert.equal(fetchCalls, 0);
});

test("generates four user-approved frames and assembles a downloadable WebM", async () => {
  const accountId = "0123456789abcdef0123456789abcdef";
  const frameData = Buffer.from("frame-image").toString("base64");
  const calls = [];
  const messages = makeElement("div");
  let urlIndex = 0;
  const window = { confirm: () => true, addEventListener() {} };
  const document = {
    readyState: "loading",
    addEventListener() {},
    getElementById(id) { return id === "messages" ? messages : null; },
    createElement(tag) {
      const element = makeElement(tag);
      if (tag === "canvas") {
        element.getContext = () => ({ clearRect() {}, drawImage() {} });
        element.captureStream = () => ({ getTracks: () => [{ stop() {} }] });
      }
      return element;
    }
  };
  class TestMediaRecorder {
    static isTypeSupported(type) { return type.includes("vp9"); }
    constructor(_stream, options) {
      this.mimeType = options.mimeType;
      this.state = "inactive";
      this.listeners = {};
    }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    start() { this.state = "recording"; }
    stop() {
      this.state = "inactive";
      this.listeners.dataavailable({ data: new Blob(["webm-data"], { type: this.mimeType }) });
      this.listeners.stop();
    }
  }
  vm.runInNewContext(generationSource, {
    window,
    document,
    fetch: async (url, options) => {
      calls.push({ url, options });
      return { ok: true, json: async () => ({ success: true, result: { image: frameData } }) };
    },
    MediaRecorder: TestMediaRecorder,
    HTMLCanvasElement: function HTMLCanvasElement() {},
    createImageBitmap: async () => ({ close() {} }),
    URL: {
      createObjectURL: () => `blob:test-${urlIndex++}`,
      revokeObjectURL() {}
    },
    Blob,
    Uint8Array,
    atob,
    setTimeout: callback => { callback(); return 1; },
    console
  });

  window.KatarinaGeneration.configure(accountId, "user-scoped-token", true);
  const reply = await window.KatarinaGeneration.skillRouter("Сделай короткую анимацию: лодка на реке");
  assert.match(reply, /WebM-анимация из 4 AI-кадров/);
  assert.equal(calls.length, 4);
  assert.equal(messages.children.length, 2);
  assert.equal(messages.children[1].children.find(child => child.tagName === "VIDEO").controls, true);
  assert.equal(messages.children[1].children.find(child => child.tagName === "A").download, "katarina-animation.webm");
});

test("does not fall through to assistant or cloud chat for a generation request", async () => {
  const calls = [];
  const window = {
    KatarinaGeneration: {
      classifyRequest: text => /нарисуй/i.test(text) ? "image" : null,
      skillRouter: async text => { calls.push(["generation", text]); return "IMAGE_READY"; }
    },
    KatarinaAssistant: {
      skillRouter: async text => { calls.push(["assistant", text]); return "ASSISTANT_REPLY"; }
    }
  };
  const document = { readyState: "loading", addEventListener() {} };
  vm.runInNewContext(cloudSource, {
    window,
    document,
    localStorage: { getItem: () => null, setItem() {} },
    fetch: async () => { calls.push(["cloud"]); throw new Error("unexpected cloud call"); },
    console
  });

  assert.equal(await window.KatarinaFreeCloud.trySkillsFirst("Нарисуй зимний лес"), "IMAGE_READY");
  assert.deepEqual(calls, [["generation", "Нарисуй зимний лес"]]);
});

test("installs the generation router immediately instead of waiting for a retry timer", async () => {
  const calls = [];
  const window = {
    KatarinaGeneration: {
      classifyRequest: text => /нарисуй/i.test(text) ? "image" : null,
      skillRouter: async () => { calls.push("generation"); return "IMAGE_READY"; }
    },
    KatarinaRuntime: {
      respond: async () => { calls.push("runtime"); return "CHAT_REPLY"; }
    }
  };
  const document = { readyState: "loading", addEventListener() {} };
  vm.runInNewContext(cloudSource, {
    window,
    document,
    localStorage: { getItem: () => null, setItem() {} },
    fetch: async () => { throw new Error("unexpected cloud call"); },
    console
  });

  assert.equal(await window.KatarinaRuntime.respond("Нарисуй зимний лес"), "IMAGE_READY");
  assert.deepEqual(calls, ["generation"]);
});

test("loads the memory runtime before skills that depend on it", () => {
  const html = fs.readFileSync(require("node:path").join(repoPath, "index.html"), "utf8");
  const memoryScript = html.indexOf('<script src="./katarina-memory.js?v=3"></script>');
  const dependentSkill = html.indexOf('<script src="katarina-memory-learning.js"></script>');
  const runtimeScript = html.indexOf('<script src="katarina-unified-runtime.js?v=20261229-1"></script>');
  const generationScript = html.indexOf('<script src="katarina-generation-skills.js"></script>');
  const cloudScript = html.indexOf('<script src="katarina-free-cloud.js"></script>');

  assert.notEqual(memoryScript, -1);
  assert.notEqual(dependentSkill, -1);
  assert.ok(memoryScript < dependentSkill);
  assert.doesNotMatch(html, /katarina-memory\.js\?v=3[^>]*\bdefer\b/);
  assert.ok(runtimeScript < generationScript && generationScript < cloudScript);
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
