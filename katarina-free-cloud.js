/**
 * Katarina Free Cloud Bridge v2
 * Надёжный перехват ответов + бесплатные модели + навыки
 */
(() => {
  "use strict";

  const STORAGE = "katarina-free-keys-v1";

  const PROVIDERS = {
    groq: {
      name: "Groq",
      base: "https://api.groq.com/openai/v1",
      model: "llama-3.3-70b-versatile",
      auth: "Bearer"
    },
    gemini: {
      name: "Gemini",
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-2.0-flash",
      auth: "Bearer"
    },
    openrouter: {
      name: "OpenRouter",
      base: "https://openrouter.ai/api/v1",
      model: "google/gemma-2-9b-it:free",
      auth: "Bearer"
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
    const key = keys[providerId];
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
        max_tokens: 700
      })
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(res.status + " " + err.slice(0, 80));
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || "";
  }

  async function tryCloud(text) {
    const keys = loadKeys();
    const messages = [
      { role: "system", content: "Ты Катарина — тёплый творческий ИИ-агент Мастерской. Отвечай по делу, на русском, коротко и полезно. Если спрашивают о навыках — перечисли что умеешь." },
      { role: "user", content: text }
    ];
    for (const id of ["groq", "gemini", "openrouter"]) {
      if (!keys[id]) continue;
      try {
        const reply = await callLLM(id, messages);
        if (reply) return reply;
      } catch (e) {
        console.warn("Cloud " + id + " failed:", e.message);
      }
    }
    return null;
  }

  function skillReply(text) {
    const lower = (text || "").toLowerCase();
    if (/навык|что умеешь|что можешь|возможности/.test(lower)) {
      return "Мои навыки:\n• Живой диалог и эмоции аватара\n• Планирование и идеи\n• Анализ текста и промпты\n• Память о проектах (локальная)\n• Речь (говори и слушай)\n• Подключение бесплатных моделей (Groq / Gemini / OpenRouter)\n• Поиск (если есть ключ Serper/Tavily)\n\nСпроси конкретнее — и я отвечу по делу.";
    }
    if (/скин|тема|внешн|оформлен/.test(lower)) {
      return "Скины аватара и темы лежат в модулях katarina-skins.js и katarina-skins-extended.js. Могу переключить стиль, если скажешь какой хочешь (тёплый, спокойный, яркий).";
    }
    if (/привет|здравств|хай|добрый|лелай|людмила/.test(lower)) {
      return "Привет, Людмила! Я Катарина. Рада тебя видеть. Чем займёмся?";
    }
    return null;
  }

  function wrapRuntime() {
    if (!window.KatarinaRuntime?.respond) return false;
    const original = window.KatarinaRuntime.respond;
    if (original.__cloudWrapped) return true;

    window.KatarinaRuntime.respond = async function(text) {
      // 1. Сначала пробуем облако, если есть ключи
      const cloud = await tryCloud(text);
      if (cloud) return cloud;

      // 2. Навыковые ответы
      const skill = skillReply(text);
      if (skill) return skill;

      // 3. Оригинал
      try {
        const result = await original.call(this, text);
        if (result && !/ограниченном бесплатном|не смогла|шаблонной/i.test(result)) {
          return result;
        }
      } catch {}

      return skillReply(text) || "Я здесь. Скажи, что нужно — план, идею, анализ или просто поговорить.";
    };
    window.KatarinaRuntime.respond.__cloudWrapped = true;
    console.info("Free Cloud Bridge: runtime wrapped");
    return true;
  }

  function injectSettingsUI() {
    if (document.getElementById("freeCloudPanel")) return;
    const panel = document.createElement("details");
    panel.id = "freeCloudPanel";
    panel.className = "memory-panel";
    panel.innerHTML = `
      <summary>Бесплатные модели и поиск</summary>
      <div class="memory-body">
        <p class="memory-muted">Ключи только в твоём браузере. Вставь и нажми «Сохранить», затем «Проверить».</p>
        <input id="keyGroq" type="password" placeholder="Groq API Key">
        <input id="keyGemini" type="password" placeholder="Gemini API Key">
        <input id="keyOpenRouter" type="password" placeholder="OpenRouter API Key">
        <input id="keySerper" type="password" placeholder="Serper API Key (поиск)">
        <input id="keyTavily" type="password" placeholder="Tavily API Key (поиск)">
        <div class="memory-actions">
          <button id="saveFreeKeys" type="button">Сохранить ключи</button>
          <button id="testFreeCloud" type="button">Проверить модели</button>
        </div>
        <div id="freeCloudStatus" class="memory-muted"></div>
      </div>
    `;
    document.querySelector(".chat-col")?.appendChild(panel);

    const keys = loadKeys();
    ["groq","gemini","openrouter","serper","tavily"].forEach(id => {
      const el = document.getElementById("key" + id.charAt(0).toUpperCase() + id.slice(1));
      if (el && keys[id]) el.value = keys[id];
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
          results.push(id + ": " + e.message.slice(0, 50));
        }
      }
      status.textContent = results.join(" · ");
    });
  }

  function init() {
    injectSettingsUI();
    if (!wrapRuntime()) {
      const timer = setInterval(() => {
        if (wrapRuntime()) clearInterval(timer);
      }, 400);
      setTimeout(() => clearInterval(timer), 8000);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.KatarinaFreeCloud = { callLLM, tryCloud, loadKeys };
  console.info("Katarina Free Cloud Bridge v2 loaded");
})();
