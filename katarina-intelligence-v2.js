/**
 * Katarina Intelligence v2
 * Улучшенная память + более умный контекст для агента.
 * Автоматически подключается после Agent Core и Memory.
 * Не ломает существующие модули.
 */
(() => {
  "use strict";

  if (!window.KatarinaAgent) {
    console.warn("Intelligence v2: Agent Core not found");
    return;
  }

  const FACTS_KEY = "katarina-memory-facts-v1";

  const Memory = {
    getFacts() {
      try { return JSON.parse(localStorage.getItem(FACTS_KEY) || "[]"); }
      catch { return []; }
    },
    addFact(text, source = "user", importance = 1) {
      if (!text || text.length < 4) return null;
      const facts = this.getFacts();
      const clean = String(text).trim().slice(0, 300);
      if (facts.some(f => f.text.toLowerCase() === clean.toLowerCase())) return null;
      const fact = {
        id: Date.now() + Math.random().toString(36).slice(2, 7),
        text: clean,
        source,
        importance,
        ts: Date.now(),
        uses: 0
      };
      facts.unshift(fact);
      localStorage.setItem(FACTS_KEY, JSON.stringify(facts.slice(0, 120)));
      return fact;
    },
    search(query, limit = 6) {
      if (!query) return this.getFacts().slice(0, limit);
      const q = query.toLowerCase();
      const words = q.split(/\s+/).filter(w => w.length > 2);
      return this.getFacts()
        .map(f => {
          const t = f.text.toLowerCase();
          let score = 0;
          if (t.includes(q)) score += 5;
          words.forEach(w => { if (t.includes(w)) score += 1; });
          score += (f.importance || 1) * 0.5;
          return { ...f, score };
        })
        .filter(f => f.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    },
    boost(id) {
      const facts = this.getFacts();
      const f = facts.find(x => x.id === id);
      if (f) { f.uses = (f.uses || 0) + 1; f.importance = Math.min(5, (f.importance || 1) + 0.2); }
      localStorage.setItem(FACTS_KEY, JSON.stringify(facts));
    },
    clear() { localStorage.removeItem(FACTS_KEY); }
  };

  function tryExtractFacts(userText) {
    if (!document.getElementById("localMemoryEnabled")?.checked) return;
    const lower = userText.toLowerCase();
    if (lower.includes("запомни") || lower.includes("помни что") || lower.includes("мой проект")) {
      Memory.addFact(userText.replace(/запомни|помни что/gi, "").trim(), "explicit", 2);
    }
    const projectMatch = userText.match(/(?:проект|работаю над|делаю)\s+([^.!?]+)/i);
    if (projectMatch) Memory.addFact("Проект: " + projectMatch[1].trim(), "dialog", 1.5);
  }

  const originalGenerate = window.KatarinaAgent.generate?.bind(window.KatarinaAgent);
  if (originalGenerate) {
    window.KatarinaAgent.generate = async function(text, skillId, context) {
      const relevant = Memory.search(text, 5);
      relevant.forEach(f => Memory.boost(f.id));
      const memoryBlock = relevant.length
        ? "\n\nРелевантные факты из памяти:\n" + relevant.map(f => "• " + f.text).join("\n")
        : "";
      const enriched = text + memoryBlock;
      const reply = await originalGenerate.call(this, enriched, skillId, context);
      tryExtractFacts(text);
      return reply;
    };
  }

  window.KatarinaAgent.registerTool("recallFacts", (q) => {
    const found = Memory.search(q || "", 8);
    if (!found.length) return "В личной памяти пока нет подходящих фактов.";
    return "Из памяти Катарины:\n" + found.map(f => `• ${f.text} (важность ${f.importance.toFixed(1)})`).join("\n");
  });

  window.KatarinaAgent.registerTool("rememberFact", (text) => {
    const f = Memory.addFact(text, "tool", 2);
    return f ? "Запомнила: " + f.text : "Уже есть похожий факт или текст слишком короткий.";
  });

  window.KatarinaMemoryV2 = Memory;
  console.info("Katarina Intelligence v2 loaded (improved memory + context)");
})();
