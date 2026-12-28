/**
 * Следующие улучшения Катарины
 * - Выбор модели (Qwen 0.5B / 1.5B)
 * - Авто-извлечение фактов в память (с согласия)
 * - Улучшенный GitHub-инспектор с кэшем
 * - Более умный self-learning
 */
(() => {
  if (!window.KatarinaAgent) {
    console.warn("Next improvements: Agent not ready");
    return;
  }

  window.KatarinaModelSelector = {
    models: [
      { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", name: "Qwen 0.5B (быстрая)", size: "~400 MB" },
      { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", name: "Qwen 1.5B (умнее)", size: "~1 GB" }
    ],
    current: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
    setModel(id) {
      this.current = id;
      localStorage.setItem("katarina-preferred-model", id);
      console.log("Preferred model set to:", id);
    },
    getPreferred() {
      return localStorage.getItem("katarina-preferred-model") || this.current;
    }
  };

  window.KatarinaAutoMemory = {
    enabled: false,
    enable() { this.enabled = true; localStorage.setItem("katarina-auto-memory", "1"); },
    disable() { this.enabled = false; localStorage.removeItem("katarina-auto-memory"); },
    maybeExtract(userText, reply) {
      if (!this.enabled || !window.KatarinaMemory) return;
      const lower = userText.toLowerCase();
      if (lower.includes("запомни") || lower.includes("это важно") || lower.includes("моё имя") || lower.includes("я люблю")) {
        window.KatarinaMemory.addFact(userText.slice(0, 200), "auto");
        console.log("Auto-fact saved");
      }
    }
  };
  if (localStorage.getItem("katarina-auto-memory")) window.KatarinaAutoMemory.enabled = true;

  const originalRun = window.KatarinaAgent.run.bind(window.KatarinaAgent);
  window.KatarinaAgent.run = async function(text, ctx) {
    const reply = await originalRun(text, ctx);
    window.KatarinaAutoMemory.maybeExtract(text, reply);
    return reply;
  };

  window.KatarinaAgent.learnFromSuccess = function(query, reply) {
    const feedback = `Успешный ответ на: "${query.slice(0, 100)}"`;
    this.learn(feedback);
  };

  console.log("Next improvements loaded. Preferred model:", window.KatarinaModelSelector.getPreferred());
})();
