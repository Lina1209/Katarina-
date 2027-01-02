/**
 * Katarina Free Cloud Bridge v4
 * Выбор модели в панели + рабочие бесплатные модели
 */
(() => {
  "use strict";

  const STORAGE = "katarina-free-keys-v1";
  const PREF = "katarina-free-pref-v1";

  const PROVIDERS = {
    groq: {
      name: "Groq",
      base: "https://api.groq.com/openai/v1",
      models: [
        { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B (лучший)" },
        { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B (быстрее)" },
        { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B" }
      ]
    },
    gemini: {
      name: "Gemini",
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      models: [
        { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash" },
        { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (быстрее)" },
        { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash" }
      ]
    },
    openrouter: {
      name: "OpenRouter",
      base: "https://openrouter.ai/api/v1",
      models: [
        { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B (free)" },
        { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B (free)" },
        { id: "openrouter/free", label: "OpenRouter Free (авто)" }
      ]
    }
  };

  function loadKeys() {
    try { return JSON.parse(localStorage.getItem(STORAGE) || "{}"); }
    catch { return {}; }
  }
  function saveKeys(keys) {
    localStorage.setItem(STORAGE, JSON.stringify(keys));
  }
  function loadPref() {
    try { return JSON.parse(localStorage.getItem(PREF) || "{}"); }
    catch { return {}; }
  }
  function savePref(pref) {
    localStorage.setItem(PREF, JSON.stringify(pref));
  }

  function getSelectedModel(providerId) {
    const pref = loadPref();
    return pref[providerId] || PROVIDERS[providerId].models[0].id;
  }

  async function callLLM(providerId, messages, modelOverride) {
    const keys = loadKeys();
    const key = (keys[providerId] || "").trim();
    if (!key) throw new Error("нет ключа");

    const p = PROVIDERS[providerId];
    const model = modelOverride || getSelectedModel(providerId);

    const res = await fetch(p.base + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + key
      },
      body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 600 })
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(res.status + " " + err.slice(0, 90));
    }
    const data = await res.json();
    return (data.choices?.[0]?.message?.content || "").trim();
  }

  async function tryCloud(text) {
    const keys = loadKeys();
    const messages = [
      { role: "system", content: "Ты Катарина — внимательный и рассудительный ИИ-помощник. Отвечай подробно, логично и по делу, на русском. Если вопрос сложный — объясни шаг за шагом. Используй данные, если они есть." },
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
      return "Мои навыки:\n• Диалог и эмоции\n• Планы и идеи\n• Анализ и промпты\n• Память\n• Речь\n• Бесплатные модели\n• Поиск\n\nСпроси конкретнее.";
    if (/скин|тема|внешн/.test(lower))
      return "Скины в модулях katarina-skins. Скажи, какой стиль хочешь.";
    if (/привет|здравств|хай|добрый|лелай|людмила/.test(lower))
      return "Привет, Людмила! Я Катарина. Чем займёмся?";
    return null;
  }

  function saveToHistory(kind, url, prompt) {
    try {
      const key = "katarina-gen-history";
      const hist = JSON.parse(localStorage.getItem(key) || "[]");
      hist.push({ kind, url, prompt, ts: Date.now() });
      localStorage.setItem(key, JSON.stringify(hist.slice(-30)));
    } catch {}
  }

  function makeDownloadBtn(url, filename) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.textContent = "Скачать";
    a.style.cssText = "display:inline-block;margin-top:6px;padding:6px 12px;background:#3a2e24;color:#efe6d6;border-radius:8px;font-size:12px;text-decoration:none";
    a.addEventListener("click", async (e) => {
      e.preventDefault();
      try {
        const blob = await fetch(url).then(r => r.blob());
        const obj = URL.createObjectURL(blob);
        const tmp = document.createElement("a");
        tmp.href = obj;
        tmp.download = filename;
        tmp.click();
        setTimeout(() => URL.revokeObjectURL(obj), 1000);
      } catch {
        window.open(url, "_blank");
      }
    });
    return a;
  }

  function injectImage(url, prompt) {
    const box = document.getElementById("messages");
    if (!box) return;
    const wrap = document.createElement("div");
    wrap.className = "msg katarina";
    wrap.style.cssText = "margin:8px 0";
    const img = document.createElement("img");
    img.src = url;
    img.alt = prompt;
    img.style.cssText = "max-width:100%;border-radius:12px;display:block";
    img.loading = "lazy";
    const cap = document.createElement("div");
    cap.style.cssText = "font-size:12px;color:#a39886;margin-top:6px";
    cap.textContent = "Сгенерировано бесплатно · Pollinations";
    const btn = makeDownloadBtn(url, "katarina-" + Date.now() + ".jpg");
    wrap.appendChild(img);
    wrap.appendChild(cap);
    wrap.appendChild(btn);
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
    saveToHistory("image", url, prompt);
  }

  function injectAnimation(frames, prompt) {
    const box = document.getElementById("messages");
    if (!box) return;
    const wrap = document.createElement("div");
    wrap.className = "msg katarina";
    wrap.style.cssText = "margin:8px 0;position:relative;max-width:512px";
    frames.forEach((src, i) => {
      const img = document.createElement("img");
      img.src = src;
      img.style.cssText = "width:100%;border-radius:12px;" + (i ? "display:none" : "");
      img.dataset.frame = i;
      wrap.appendChild(img);
    });
    const cap = document.createElement("div");
    cap.style.cssText = "font-size:12px;color:#a39886;margin-top:6px";
    cap.textContent = "Простая анимация из 4 кадров · бесплатно";
    const btn = makeDownloadBtn(frames[0], "katarina-frame-" + Date.now() + ".jpg");
    btn.textContent = "Скачать первый кадр";
    wrap.appendChild(cap);
    wrap.appendChild(btn);
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
    let fi = 0;
    setInterval(() => {
      wrap.querySelectorAll("img").forEach((img, idx) => img.style.display = idx === fi ? "" : "none");
      fi = (fi + 1) % frames.length;
    }, 800);
    saveToHistory("animation", frames, prompt);
  }

  function restoreGenHistory() {
    try {
      const hist = JSON.parse(localStorage.getItem("katarina-gen-history") || "[]");
      const box = document.getElementById("messages");
      if (!box || !hist.length) return;
      hist.forEach(item => {
        if (item.kind === "image") injectImage(item.url, item.prompt);
        else if (item.kind === "animation" && Array.isArray(item.url)) injectAnimation(item.url, item.prompt);
      });
    } catch {}
  }

  async function trySkillsFirst(text) {
    const lower = String(text || "").toLowerCase();
    // Direct image or video generation
    const wantsImage = /нарисуй|сгенерируй\s*(?:изображение|картинку|фото)|создай\s*(?:изображение|картинку|фото)|картинк[ауе]|изображени[ея]|покажи\s*(?:как\s*)?выглядит|визуализ/.test(lower);
    const wantsVideo = /видео|анимаци|ролик|оживи|animate/.test(lower);
    const hasDescription = /волосы|глаза|одежд|персонаж|девушка|портрет|внешност/.test(lower) && text.length > 80;
    if (wantsImage || wantsVideo || hasDescription) {
      let prompt = String(text || "")
        .replace(/^(?:нарисуй|сгенерируй|создай|сделай|покажи|оживи)\s*(?:мне\s*)?(?:изображение|картинку|фото|видео|анимацию|ролик)?\s*/i, "")
        .replace(/[«»""*]/g, "")
        .replace(/\*\*/g, "")
        .trim();
      if (prompt.length > 300) prompt = prompt.slice(0, 300);
      if (!prompt) prompt = "a red-haired girl with a golden braid, emerald eyes, literary mood";
      const seed = Math.floor(Math.random() * 100000);
      if (wantsVideo) {
        const frames = [0,1,2,3].map(i => "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt + ", frame " + (i+1)) + "?width=512&height=512&seed=" + (seed+i) + "&nologo=true");
        injectAnimation(frames, prompt);
        return "Создала простую анимацию по описанию. Кадры выше.";
      } else {
        const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt) + "?width=768&height=768&seed=" + seed + "&nologo=true";
        injectImage(url, prompt);
        return "Нарисовала по описанию. Изображение выше.";
      }
    }
    if (/погод|температур|weather|forecast|прогноз/.test(lower)) {
      try {
        let city = "Semey";
        if (/семе|semey|semej/i.test(lower)) city = "Semey";
        else if (/алмат|almaty/i.test(lower)) city = "Almaty";
        else if (/астан|astana/i.test(lower)) city = "Astana";
        else if (/москв|moscow/i.test(lower)) city = "Moscow";
        const geo = await fetch("https://geocoding-api.open-meteo.com/v1/search?name=" + encodeURIComponent(city) + "&count=1&language=ru").then(r => r.json());
        const loc = geo.results?.[0];
        if (loc) {
          const w = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + loc.latitude + "&longitude=" + loc.longitude + "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto").then(r => r.json());
          const c = w.current || {};
          const codes = {0:"ясно",1:"преимущественно ясно",2:"переменная облачность",3:"пасмурно",45:"туман",61:"небольшой дождь",63:"дождь",71:"небольшой снег",73:"снег",95:"гроза"};
          const desc = codes[c.weather_code] || "неизвестно";
          return "Погода в " + (loc.name || city) + ":\nСейчас " + Math.round(c.temperature_2m) + "°C (ощущается " + Math.round(c.apparent_temperature) + "°C), " + desc + ". Ветер " + Math.round(c.wind_speed_10m) + " км/ч.";
        }
      } catch (e) { console.warn("direct weather:", e); }
    }
    if (window.KatarinaAssistant?.skillRouter) {
      try {
        const skill = await window.KatarinaAssistant.skillRouter(text);
        if (skill) return skill;
      } catch (e) { console.warn("assistant skill:", e); }
    }
    if (window.KatarinaGeneration?.skillRouter) {
      try {
        const gen = await window.KatarinaGeneration.skillRouter(text);
        if (gen) return gen;
      } catch (e) { console.warn("generation skill:", e); }
    }
    return null;
  }

  function wrapRuntime() {
    if (!window.KatarinaRuntime?.respond) return false;
    const original = window.KatarinaRuntime.respond;
    if (original.__cloudWrapped) return true;

    window.KatarinaRuntime.respond = async function(text) {
      const skill = await trySkillsFirst(text);
      if (skill) return skill;
      const quick = skillReply(text);
      if (quick) return quick;
      const cloud = await tryCloud(text);
      if (cloud) return cloud;
      try {
        const result = await original.call(this, text);
        if (result && !/ограниченном бесплатном|не смогла|шаблонной|нет доступа к актуальной погоде/i.test(result))
          return result;
      } catch {}
      return "Я здесь. Скажи, что нужно.";
    };
    window.KatarinaRuntime.respond.__cloudWrapped = true;
    return true;
  }

  function makeKeyField(id, placeholder) {
    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;gap:6px;align-items:flex-start;margin:6px 0";
    wrap.innerHTML = `
      <textarea id="key${id}" rows="2" placeholder="${placeholder}"
        style="flex:1;min-height:40px;font-family:monospace;font-size:12px;padding:8px;border-radius:8px;background:#221c18;color:#efe6d6;border:1px solid #3a322c;resize:vertical"></textarea>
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
        <p class="memory-muted">Выбери модель для каждого провайдера. Ключи видны и редактируются.</p>
        <div id="modelSelectors" style="display:grid;gap:8px;margin:8px 0"></div>
        <div id="keyFields"></div>
        <div class="memory-actions" style="margin-top:8px">
          <button id="saveFreeKeys" type="button">Сохранить</button>
          <button id="testFreeCloud" type="button">Проверить</button>
        </div>
        <div id="freeCloudStatus" class="memory-muted" style="margin-top:6px;white-space:pre-wrap"></div>
      </div>
    `;
    document.querySelector(".chat-col")?.appendChild(panel);

    const selectors = document.getElementById("modelSelectors");
    const pref = loadPref();
    for (const [pid, p] of Object.entries(PROVIDERS)) {
      const row = document.createElement("label");
      row.style.cssText = "display:flex;flex-direction:column;gap:4px;font-size:13px;color:#b6a995";
      row.innerHTML = p.name + ` <select id="model${pid}" style="padding:8px;border-radius:8px;background:#221c18;color:#efe6d6;border:1px solid #3a322c">
        ${p.models.map(m => `<option value="${m.id}" ${pref[pid]===m.id?"selected":""}>${m.label}</option>`).join("")}
      </select>`;
      selectors.appendChild(row);
    }

    const fields = document.getElementById("keyFields");
    [["Groq","Groq API Key"],["Gemini","Gemini API Key"],["OpenRouter","OpenRouter API Key"],["Serper","Serper (поиск)"],["Tavily","Tavily (поиск)"]].forEach(([id, ph]) => {
      fields.appendChild(makeKeyField(id, ph));
    });

    const keys = loadKeys();
    ["Groq","Gemini","OpenRouter","Serper","Tavily"].forEach(id => {
      const el = document.getElementById("key" + id);
      const k = keys[id.toLowerCase()];
      if (el && k) el.value = k;
    });

    panel.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const target = document.getElementById(btn.dataset.for);
      if (!target) return;
      if (btn.dataset.action === "paste") {
        try { target.value = (await navigator.clipboard.readText()).trim(); target.focus(); }
        catch { target.focus(); }
      }
      if (btn.dataset.action === "clear") { target.value = ""; target.focus(); }
    });

    document.getElementById("saveFreeKeys")?.addEventListener("click", () => {
      saveKeys({
        groq: document.getElementById("keyGroq").value.trim(),
        gemini: document.getElementById("keyGemini").value.trim(),
        openrouter: document.getElementById("keyOpenRouter").value.trim(),
        serper: document.getElementById("keySerper").value.trim(),
        tavily: document.getElementById("keyTavily").value.trim()
      });
      const newPref = {};
      for (const pid of Object.keys(PROVIDERS)) {
        newPref[pid] = document.getElementById("model" + pid)?.value;
      }
      savePref(newPref);
      document.getElementById("freeCloudStatus").textContent = "Сохранено. Нажми «Проверить».";
    });

    document.getElementById("testFreeCloud")?.addEventListener("click", async () => {
      const status = document.getElementById("freeCloudStatus");
      status.textContent = "Проверяю…";
      const keys = loadKeys();
      const results = [];
      for (const id of ["groq", "gemini", "openrouter"]) {
        if (!keys[id]) { results.push(id + ": нет ключа"); continue; }
        const model = getSelectedModel(id);
        try {
          const r = await callLLM(id, [{ role: "user", content: "Скажи одно слово: работает" }], model);
          results.push(id + " (" + model.split("/").pop() + "): " + (r ? "ок" : "пусто"));
        } catch (e) {
          results.push(id + ": " + e.message.slice(0, 70));
        }
      }
      status.textContent = results.join("\n");
    });
  }

  function init() {
    setTimeout(restoreGenHistory, 500);
    injectSettingsUI();
    let tries = 0;
    const t = setInterval(() => {
      wrapRuntime();
      if (typeof window.callLLM === "function" && !window.callLLM.__skillsPatched) {
        const orig = window.callLLM;
        window.callLLM = async function(text) {
          const skill = await trySkillsFirst(text);
          if (skill) return skill;
          return orig.apply(this, arguments);
        };
        window.callLLM.__skillsPatched = true;
      }
      tries++;
      if (tries > 50) clearInterval(t);
    }, 200);
  }

  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init);
  else
    init();

  window.KatarinaFreeCloud = { callLLM, tryCloud, loadKeys, getSelectedModel };
  console.info("Katarina Free Cloud Bridge v4 loaded");
})();
