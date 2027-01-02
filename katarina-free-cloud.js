/**
 * Katarina Free Cloud Bridge
 * Подключение бесплатных продвинутых моделей и поиска
 * Ключи хранятся только в localStorage пользователя
 */
(() => {
  "use strict";

  const STORAGE = "katarina-free-keys-v1";

  const PROVIDERS = {
    groq: {
      name: "Groq (быстрый)",
      base: "https://api.groq.com/openai/v1",
      model: "openai/gpt-oss-120b",
      auth: "Bearer"
    },
    gemini: {
      name: "Gemini Flash",
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      model: "gemini-3.8-flash",
      auth: "Bearer"
    },
    openrouter: {
      name: "OpenRouter Free",
      base: "https://openrouter.ai/api/v1",
      model: "openrouter/free",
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
    if (!key) throw new Error("Нет ключа для " + providerId);

    const p = PROVIDERS[providerId];
    const body = {
      model: p.model,
      messages,
      temperature: 0.7,
      max_tokens: 800
    };

    const headers = { "Content-Type": "application/json" };
    if (p.auth === "Bearer") headers.Authorization = "Bearer " + key;

    const res = await fetch(p.base + "/chat/completions", {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(providerId + " " + res.status + ": " + err.slice(0, 120));
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || "";
  }

  async function webSearch(query) {
    const keys = loadKeys();
    if (keys.serper) {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": keys.serper
        },
        body: JSON.stringify({ q: query, num: 5 })
      });
      if (res.ok) {
        const data = await res.json();
        return (data.organic || []).slice(0, 5).map(r => ({
          title: r.title,
          snippet: r.snippet,
          link: r.link
        }));
      }
    }
    if (keys.tavily) {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + keys.tavily
        },
        body: JSON.stringify({ query, max_results: 5 })
      });
      if (res.ok) {
        const data = await res.json();
        return (data.results || []).slice(0, 5).map(r => ({
          title: r.title,
          snippet: r.content,
          link: r.url
        }));
      }
    }
    return null;
  }

  function injectSettingsUI() {
    if (document.getElementById("freeCloudPanel")) return;
    const panel = document.createElement("details");
    panel.id = "freeCloudPanel";
    panel.className = "memory-panel";
    panel.innerHTML = `
      <summary>Бесплатные модели и поиск</summary>
      <div class="memory-body">
        <p class="memory-muted">Ключи хранятся только в твоём браузере. Получи бесплатные ключи:</p>
        <ul class="memory-muted" style="margin:8px 0;padding-left:18px">
          <li>Groq: console.groq.com</li>
          <li>Gemini: aistudio.google.com</li>
          <li>OpenRouter: openrouter.ai</li>
          <li>Serper: serper.dev (2500 бесплатно)</li>
          <li>Tavily: tavily.com</li>
        </ul>
        <input id="keyGroq" type="password" placeholder="Groq API Key">
        <input id="keyGemini" type="password" placeholder="Gemini API Key">
        <input id="keyOpenRouter" type="password" placeholder="OpenRouter API Key">
        <input id="keySerper" type="password" placeholder="Serper API Key">
        <input id="keyTavily" type="password" placeholder="Tavily API Key">
        <div class="memory-actions">
          <button id="saveFreeKeys" type="button">Сохранить ключи</button>
          <button id="testFreeCloud" type="button">Проверить</button>
        </div>
        <div id="freeCloudStatus" class="memory-muted"></div>
      </div>
    `;
    const chatCol = document.querySelector(".chat-col");
    if (chatCol) chatCol.appendChild(panel);

    const keys = loadKeys();
    if (keys.groq) document.getElementById("keyGroq").value = keys.groq;
    if (keys.gemini) document.getElementById("keyGemini").value = keys.gemini;
    if (keys.openrouter) document.getElementById("keyOpenRouter").value = keys.openrouter;
    if (keys.serper) document.getElementById("keySerper").value = keys.serper;
    if (keys.tavily) document.getElementById("keyTavily").value = keys.tavily;

    document.getElementById("saveFreeKeys")?.addEventListener("click", () => {
      saveKeys({
        groq: document.getElementById("keyGroq").value.trim(),
        gemini: document.getElementById("keyGemini").value.trim(),
        openrouter: document.getElementById("keyOpenRouter").value.trim(),
        serper: document.getElementById("keySerper").value.trim(),
        tavily: document.getElementById("keyTavily").value.trim()
      });
      document.getElementById("freeCloudStatus").textContent = "Ключи сохранены в браузере.";
    });

    document.getElementById("testFreeCloud")?.addEventListener("click", async () => {
      const status = document.getElementById("freeCloudStatus");
      status.textContent = "Проверяю…";
      const keys = loadKeys();
      const results = [];
      for (const id of ["groq", "gemini", "openrouter"]) {
        if (!keys[id]) continue;
        try {
          await callLLM(id, [{ role: "user", content: "Ответь одним словом: работает" }]);
          results.push(id + ": ок");
        } catch (e) {
          results.push(id + ": " + e.message.slice(0, 40));
        }
      }
      if (keys.serper || keys.tavily) {
        try {
          const hits = await webSearch("тест");
          results.push("поиск: " + (hits ? hits.length + " результатов" : "нет"));
        } catch {
          results.push("поиск: ошибка");
        }
      }
      status.textContent = results.join(" · ") || "Нет ключей";
    });
  }

  function enhanceWithCloud() {
    const original = window.KatarinaRuntime?.respond;
    if (!original) return;

    window.KatarinaRuntime.respond = async function(text) {
      const keys = loadKeys();
      const hasAny = keys.groq || keys.gemini || keys.openrouter;

      if (hasAny && /поищи|найди в интернете|актуальн|новост|что сейчас/.test((text || "").toLowerCase())) {
        const hits = await webSearch(text);
        if (hits && hits.length) {
          const context = hits.map(h => h.title + ": " + h.snippet).join("\n");
          const messages = [
            { role: "system", content: "Ты Катарина. Отвечай по найденной информации, кратко и по делу." },
            { role: "user", content: "Вопрос: " + text + "\n\nНайдено:\n" + context }
          ];
          for (const id of ["groq", "gemini", "openrouter"]) {
            if (!keys[id]) continue;
            try { return await callLLM(id, messages); } catch {}
          }
        }
      }

      if (hasAny) {
        const messages = [
          { role: "system", content: "Ты Катарина — творческий ИИ-агент. Отвечай тепло, по делу, на русском." },
          { role: "user", content: text }
        ];
        for (const id of ["groq", "gemini", "openrouter"]) {
          if (!keys[id]) continue;
          try { return await callLLM(id, messages); } catch {}
        }
      }

      return original.call(this, text);
    };
  }

  function init() {
    injectSettingsUI();
    enhanceWithCloud();
    console.info("Katarina Free Cloud Bridge loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.KatarinaFreeCloud = { callLLM, webSearch, loadKeys };
})();
