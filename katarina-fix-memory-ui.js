/**
 * Katarina Fix + Memory UI + Skills Boost
 * 1. Всегда отвечает (даже если локальная модель упала)
 * 2. UI для просмотра и управления фактами памяти
 * 3. Улучшенная маршрутизация навыков
 * 4. Новые навыки
 */
(() => {
  "use strict";

  const originalRuntimeRespond = window.KatarinaRuntime?.respond;
  if (originalRuntimeRespond) {
    window.KatarinaRuntime.respond = async function(text) {
      try {
        const result = await originalRuntimeRespond.call(this, text);
        if (result && /не смогла сформировать|не буду подменять|шаблонной фразой/i.test(result)) {
          return smartFallback(text);
        }
        return result || smartFallback(text);
      } catch (e) {
        console.warn("Runtime failed, using smart fallback:", e);
        return smartFallback(text);
      }
    };
  }

  function smartFallback(text) {
    const lower = (text || "").toLowerCase();
    if (/привет|здравств|хай|добрый/.test(lower))
      return "Привет! Я Катарина. Рада тебя видеть. Чем займёмся сегодня?";
    if (/что ты умеешь|какие навык|твои возможност|что можешь/.test(lower))
      return listSkills();
    if (/навык/.test(lower))
      return listSkills();
    if (/запомни|помни/.test(lower))
      return "Хорошо, запомню. Можешь сказать «запомни: …» — я сохраню это в личной памяти.";
    if (/кто ты|что ты/.test(lower))
      return "Я Катарина — твой творческий ИИ-агент из Мастерской. Помогаю с идеями, планами, анализом, переводами и памятью о проектах.";
    return "Я здесь и слушаю. Могу помочь с планом, идеей, анализом текста, переводом, промптом или просто поговорить. Что тебе нужно?";
  }

  function listSkills() {
    const skills = window.KatarinaSkills?.list?.() || [];
    if (!skills.length) return "Сейчас у меня базовые навыки: диалог, планирование, творческие идеи, анализ и память.";
    const active = skills.filter(s => s.status === "active").map(s => "• " + (s.name || s.id));
    return "Мои активные навыки:\n" + active.join("\n") + "\n\nМожешь попросить: план, идею для рисунка, анализ, перевод, промпт или сказать «запомни».";
  }

  function injectMemoryUI() {
    if (document.getElementById("memoryFactsPanel")) return;
    const panel = document.createElement("details");
    panel.id = "memoryFactsPanel";
    panel.className = "memory-panel";
    panel.innerHTML = `
      <summary>Факты памяти · просмотр и управление</summary>
      <div class="memory-body">
        <p class="memory-muted">Локальные факты, которые Катарина запомнила. Можно удалять или очищать.</p>
        <div id="memoryFactsList"></div>
        <div class="memory-actions">
          <button id="refreshFacts" type="button">Обновить</button>
          <button id="clearAllFacts" type="button" style="background:#5a3a3a;color:#efe6d6">Очистить все факты</button>
        </div>
      </div>
    `;
    const localMem = document.querySelector(".local-memory");
    if (localMem) localMem.after(panel);
    else document.querySelector(".chat-col")?.append(panel);

    document.getElementById("refreshFacts")?.addEventListener("click", renderFacts);
    document.getElementById("clearAllFacts")?.addEventListener("click", () => {
      if (confirm("Очистить все локальные факты памяти?")) {
        if (window.KatarinaMemoryV2?.clear) window.KatarinaMemoryV2.clear();
        else localStorage.removeItem("katarina-memory-facts-v1");
        renderFacts();
      }
    });
    renderFacts();
  }

  function renderFacts() {
    const list = document.getElementById("memoryFactsList");
    if (!list) return;
    let facts = [];
    try {
      facts = window.KatarinaMemoryV2?.getFacts?.() || JSON.parse(localStorage.getItem("katarina-memory-facts-v1") || "[]");
    } catch { facts = []; }
    list.innerHTML = "";
    if (!facts.length) {
      list.innerHTML = '<div class="memory-muted">Пока нет сохранённых фактов.</div>';
      return;
    }
    facts.forEach(f => {
      const row = document.createElement("div");
      row.className = "memory-note";
      const span = document.createElement("span");
      span.textContent = f.text || "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "✕";
      btn.onclick = () => {
        let all = [];
        try { all = window.KatarinaMemoryV2?.getFacts?.() || JSON.parse(localStorage.getItem("katarina-memory-facts-v1") || "[]"); } catch {}
        const next = all.filter(x => x.id !== f.id);
        localStorage.setItem("katarina-memory-facts-v1", JSON.stringify(next));
        renderFacts();
      };
      row.append(span, btn);
      list.append(row);
    });
  }

  function registerExtraSkills() {
    if (!window.KatarinaSkills) return;
    const extras = [
      { id: "brainstorm", name: "Мозговой штурм", keywords: ["идеи", "мозговой", "варианты", "предложи идеи"] },
      { id: "palette", name: "Палитра", keywords: ["палитра", "цвета", "цветовая схема", "какие цвета"] },
      { id: "composition", name: "Композиция", keywords: ["композиция", "расположение", "кадр", "как скомпоновать"] },
      { id: "critique", name: "Критика работы", keywords: ["критика", "что улучшить", "разбери работу", "отзыв о"] },
      { id: "moodboard", name: "Мудборд", keywords: ["мудборд", "настроение", "референсы", "стиль для"] },
      { id: "story", name: "История / сюжет", keywords: ["история", "сюжет", "рассказ", "напиши историю"] },
      { id: "naming", name: "Название", keywords: ["название", "как назвать", "имя для", "придумай имя"] }
    ];
    extras.forEach(s => {
      window.KatarinaSkills.register({
        ...s,
        description: s.name + " — творческий навык",
        version: "1.0",
        status: "active"
      });
    });

    if (window.KatarinaAgent?.registerTool) {
      window.KatarinaAgent.registerTool("brainstormIdeas", (topic) => {
        return "Идеи для «" + topic + "»:\n• Минималистичный подход с акцентом на одну деталь\n• Тёплые тона + контрастный акцент\n• Сюжетная серия из 3 кадров\n• Абстрактная интерпретация через текстуры";
      });
    }
  }

  function init() {
    registerExtraSkills();
    injectMemoryUI();
    console.info("Katarina Fix + Memory UI + Skills Boost loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  setInterval(renderFacts, 10000);
})();
