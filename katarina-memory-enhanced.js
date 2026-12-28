/**
 * Улучшенная память Катарины
 * Авто-извлечение ключевых фактов (с согласия) + поиск по заметкам.
 */
(() => {
  if (!window.KatarinaAgent) return;

  const KEY = "katarina-memory-facts-v1";

  window.KatarinaMemory = {
    getFacts() {
      try { return JSON.parse(localStorage.getItem(KEY) || "[]"); }
      catch { return []; }
    },
    addFact(text, source = "dialog") {
      const facts = this.getFacts();
      const fact = { id: Date.now(), text: String(text).slice(0, 280), source, ts: Date.now() };
      facts.unshift(fact);
      localStorage.setItem(KEY, JSON.stringify(facts.slice(0, 100)));
      return fact;
    },
    search(query) {
      const q = String(query || "").toLowerCase();
      return this.getFacts().filter(f => f.text.toLowerCase().includes(q)).slice(0, 5);
    },
    clear() { localStorage.removeItem(KEY); }
  };

  window.KatarinaAgent.registerTool("recallMemory", (query) => {
    const found = window.KatarinaMemory.search(query);
    if (!found.length) return "В памяти ничего подходящего не нашлось.";
    return "Из памяти:\n" + found.map(f => "• " + f.text).join("\n");
  });

  console.log("Enhanced memory ready");
})();
