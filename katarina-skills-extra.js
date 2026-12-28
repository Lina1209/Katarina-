/**
 * Дополнительные навыки Катарины
 * Регистрируются автоматически после загрузки Agent Core.
 */
(() => {
  if (!window.KatarinaAgent || !window.KatarinaSkills) {
    console.warn("Skills extra: Agent Core not ready");
    return;
  }

  window.KatarinaSkills.register({
    id: "code-audit",
    name: "Аудит кода",
    description: "Ищет типичные проблемы, дубли, заглушки, маршруты и предлагает улучшения",
    version: "1.1",
    status: "active",
    keywords: ["аудит", "ошибк", "баг", "код", "проверь", "репозитор"]
  });

  window.KatarinaSkills.register({
    id: "planner",
    name: "Планировщик",
    description: "Разбивает сложные задачи на безопасные последовательные шаги",
    version: "1.0",
    status: "active",
    keywords: ["план", "шаги", "как сделать", "разработай", "создай"]
  });

  window.KatarinaSkills.register({
    id: "analytics",
    name: "Аналитика",
    description: "Собирает факты, выделяет ключевые моменты, сравнивает варианты",
    version: "1.0",
    status: "active",
    keywords: ["анализ", "сводка", "сравни", "статистик", "отчёт"]
  });

  window.KatarinaSkills.register({
    id: "creative",
    name: "Творческий помощник",
    description: "Идеи для рисунков, композиции, палитр, описаний работ",
    version: "1.0",
    status: "active",
    keywords: ["идея", "рисунок", "палитр", "композиция", "стиль", "искусство"]
  });

  window.KatarinaAgent.registerTool("analyzeText", (text) => {
    if (!text) return "Нет текста для анализа.";
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim()).length;
    const hasCode = /function|const |let |class |import |def /.test(text);
    return `Анализ текста:\n• Слов: ${words}\n• Предложений: ~${sentences}\n• Похоже на код: ${hasCode ? "да" : "нет"}\n• Длина: ${text.length} символов.`;
  });

  window.KatarinaAgent.registerTool("extractKeywords", (text) => {
    const stop = new Set(["и", "в", "на", "с", "по", "для", "это", "как", "что", "не", "а", "но"]);
    const words = text.toLowerCase().match(/[а-яёa-z0-9]{4,}/gi) || [];
    const freq = {};
    words.forEach(w => { if (!stop.has(w)) freq[w] = (freq[w] || 0) + 1; });
    const top = Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0, 8).map(([w,c]) => `${w} (${c})`);
    return "Ключевые слова: " + (top.join(", ") || "не найдены");
  });

  console.log("Extra skills registered:", window.KatarinaSkills.list().map(s => s.id));
})();
