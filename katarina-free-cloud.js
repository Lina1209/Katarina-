/**
 * Katarina Free Cloud Bridge v3
 * Рабочие бесплатные модели + удобные поля ключей
 */
(() => {
  "use strict";

  const STORAGE = "katarina-free-keys-v1";

  const PROVIDERS = {
    groq: {
      name: "Groq",
      base: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-120b"
    },
    gemini: {
      name: "Gemini",
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-3.8-flash"
    },
    openrouter: {
      name: "OpenRouter",
      base: "https://openrouter.ai/api/v1",
      model: "google/gemma-4-31b-it:free"
    }
  };

  function loadKeys() {
    try { return JSON.parse(localStorage.getItem(STORAGE) || "{}"); }
    catch { return {}; }
  }
  function saveKeys(keys) {
    localStorage.setItem(STORAGE, JSON.stringify(keys));
  }

  async function callLLM(providerId, messages) {
    const keys = loadKeys();
    const key = (keys[providerId] || "").trim();
    if (!key) throw new Error("нет ключа");

    const p = PROVIDERS[providerId];
    const res = await fetch(p.base + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key
      },
      body: JSON.stringify({
        model: p.model,
        messages,
        temperature: 0.7,
        max_tokens: 600
      })
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(res.status + " " + err.slice(0, 100));
    }
    const data = await res.json();
    return (data.choices?.[0]?.message?.content || "").trim();
  }

  async function tryCloud(text) {
    const keys = loadKeys();
    const messages = [
      { role: "system", content: "Ты Катарина — тёплый творческий ИИ-агент. Отвечай по делу, на русском, коротко." },
      { role: "user", content: text }
    ];
    for (const id of ["groq", "gemini", "openrouter"]) {
      if (!keys[id]) continue;
      try {
        const reply = await callLLM(id, messages);
        if (reply) return reply;
      } catch (e) {
        console.warn(id + ":", e.message);
      }
    }
    return null;
  }

  function skillReply(text) {
    const lower = (text || "").toLowerCase();
    if (/навык|что умеешь|что можешь|возможности/.test(lower))
      return "Мои навыки:\n• Диалог и эмоции аватара\n• Планы и идеи\n• Анализ и промпты\n• Память проектов\n• Речь\n• Бесплатные модели (Groq / Gemini / OpenRouter)\n• Поиск (Serper / Tavily)\n\nСпроси конкретнее.";
    if (/скин|тема|внешн/.test(lower))
      return "Скины и темы в модулях katarina-skins.js. Скажи, какой стиль хочешь — тёплый, спокойный или яркий.";
    if (/привет|здравств|хай|добрый|лелай|людмила/.test(lower))
      return "Привет, Людмила! Я Катарина. Рада тебя видеть. Чем займёмся?";
    return null;
  }

  function wrapRuntime() {
    if (!window.KatarinaRuntime?.respond) return false;
    const original = window.KatarinaRuntime.respond;
    if (original.__cloudWrapped) return true;

    window.KatarinaRuntime.respond = async function(text) {
      const cloud = await tryCloud(text);
      if (cloud) return cloud;
      const skill = skillReply(text);
      if (skill) return skill;
      try {
        const result = await original.call(this, text);
        if (result && !/ограниченном бесплатном|не смогла|шаблонной/i.test(result))
          return result;
      } catch {}
      return skillReply(text) || "Я здесь. Скажи, что нужно.";
    };
    window.KatarinaRuntime.respond.__cloudWrapped = true;
    return true;
  }

  function makeKeyField(id, label, placeholder) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;gap:6px;align-items:flex-start;margin:6px 0";
    wrap.innerHTML = `
      <textarea id="key${id}" rows="2" placeholder="${placeholder}"
        style="flex:1;min-height:44px;font-family:monospace;font-size:12px;padding:8px;border-radius:8px;background:#221c18;color:#efe6d6;border:1px solid #3a322c;resize:vertical"></textarea>
      <div style="display:flex;flex-direction:column;gap:4px">
        <button type="button" data-action="paste" data-for="key${id}" style="height:auto;padding:6px 10px;font-size:12px">Вставить</button>
        <button type="button" data-action="clear" data-for="key${id}" style="height:auto;padding:6px 10px;font-size:12px;background:#3a2e24;color:#efe6d6">Очистить</button>
      </div>
    `;
    return wrap;
  }

  function injectSettingsUI() {
    if (document.getElementById("freeCloudPanel")) return;
    const panel = document.createElement("details");
    panel.id = "freeCloudPanel";
    panel.className = "memory-panel";
    panel.open = true;
    panel.innerHTML = `
      <summary>Бесплатные модели и поиск</summary>
      <div class="memory-body">
        <p class="memory-muted">Ключи видны и редактируются. Можно вставлять длинные коды.</p>
        <div id="keyFields"></div>
        <div class="memory-actions" style="margin-top:8px">
          <button id="saveFreeKeys" type="button">Сохранить ключи</button>
          <button id="testFreeCloud" type="button">Проверить модели</button>
        </div>
        <div id="freeCloudStatus" class="memory-muted" style="margin-top:6px;white-space:pre-wrap"></div>
      </div>
    `;
    document.querySelector(".chat-col")?.appendChild(panel);

    const fields = document.getElementById("keyFields");
    const defs = [
      ["Groq", "Groq API Key (console.groq.com)"],
      ["Gemini", "Gemini API Key (aistudio.google.com)"],
      ["OpenRouter", "OpenRouter API Key (openrouter.ai)"],
      ["Serper", "Serper API Key (поиск, serper.dev)"],
      ["Tavily", "Tavily API Key (поиск, tavily.com)"]
    ];
    defs.forEach(([id, ph]) => fields.appendChild(makeKeyField(id, id, ph)));

    const keys = loadKeys();
    ["Groq","Gemini","OpenRouter","Serper","Tavily"].forEach(id => {
      const el = document.getElementById("key" + id);
      const key = keys[id.toLowerCase()];
      if (el && key) el.value = key;
    });

    panel.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const target = document.getElementById(btn.dataset.for);
      if (!target) return;
      if (btn.dataset.action === "paste") {
        try {
          const text = await navigator.clipboard.readText();
          target.value = text.trim();
          target.focus();
        } catch {
          target.focus();
          document.execCommand("paste");
        }
      }
      if (btn.dataset.action === "clear") {
        target.value = "";
        target.focus();
      }
    });

    document.getElementById("saveFreeKeys")?.addEventListener("click", () => {
      saveKeys({
        groq: document.getElementById("keyGroq").value.trim(),
        gemini: document.getElementById("keyGemini").value.trim(),
        openrouter: document.getElementById("keyOpenRouter").value.trim(),
        serper: document.getElementById("keySerper").value.trim(),
        tavily: document.getElementById("keyTavily").value.trim()
      });
      document.getElementById("freeCloudStatus").textContent = "Ключи сохранены. Нажми «Проверить модели».";
    });

    document.getElementById("testFreeCloud")?.addEventListener("click", async () => {
      const status = document.getElementById("freeCloudStatus");
      status.textContent = "Проверяю…";
      const keys = loadKeys();
      const results = [];
      for (const id of ["groq", "gemini", "openrouter"]) {
        if (!keys[id]) { results.push(id + ": нет ключа"); continue; }
        try {
          const r = await callLLM(id, [{ role: "user", content: "Скажи одно слово: работает" }]);
          results.push(id + ": " + (r ? "ок" : "пусто"));
        } catch (e) {
          results.push(id + ": " + e.message.slice(0, 60));
        }
      }
      status.textContent = results.join("\n");
    });
  }

  function init() {
    injectSettingsUI();
    if (!wrapRuntime()) {
      const t = setInterval(() => { if (wrapRuntime()) clearInterval(t); }, 400);
      setTimeout(() => clearInterval(t), 8000);
    }
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else
    init();

  window.KatarinaFreeCloud = { callLLM, tryCloud, loadKeys };
  console.info("Katarina Free Cloud Bridge v3 loaded");
})();
