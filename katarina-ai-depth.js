/**
 * Глубина ИИ: поиск проблем, исправления, исследование, написание текстов
 */
(() => {
  if (!window.KatarinaAgent) return;

  window.KatarinaSkills.register({
    id: "debug-fix",
    name: "Поиск и исправление",
    description: "Находит ошибки, предлагает и (по запросу) готовит исправления",
    version: "1.0",
    status: "active",
    keywords: ["исправь", "почини", "баг", "ошибка", "проблема", "debug", "fix", "решение"]
  });

  window.KatarinaSkills.register({
    id: "research",
    name: "Исследование",
    description: "Ищет информацию, сравнивает источники, делает выводы",
    version: "1.0",
    status: "active",
    keywords: ["исследуй", "найди информацию", "что известно", "сравни", "вывод", "research", "проанализируй"]
  });

  window.KatarinaSkills.register({
    id: "writing",
    name: "Написание текстов",
    description: "Пишет статьи, описания, письма, структурированные тексты",
    version: "1.0",
    status: "active",
    keywords: ["напиши", "сочини", "текст", "статья", "описание", "письмо", "write", "составь"]
  });

  window.KatarinaAgent.registerTool("analyzeProblem", (description) => {
    return `Анализ проблемы:\n1. Суть: ${description.slice(0, 120)}\n2. Возможные причины: (нужен контекст кода/логов)\n3. Рекомендуемые шаги проверки\n4. Безопасный план исправления\nПришли код или ссылку на репозиторий для точного разбора.`;
  });

  window.KatarinaAgent.registerTool("researchPlan", (topic) => {
    return `План исследования «${topic}»:\n• Сформулировать точный вопрос\n• Собрать 2–3 независимых источника\n• Выделить факты vs мнения\n• Сделать краткий вывод с указанием неопределённости\n• Предложить следующие шаги`;
  });

  const originalFallback = window.KatarinaAgent.fallback.bind(window.KatarinaAgent);
  window.KatarinaAgent.fallback = function(text, skillId) {
    if (skillId === "debug-fix") return "Готова искать и исправлять. Опиши проблему или пришли код/ссылку на репозиторий — разберу и предложу безопасные шаги.";
    if (skillId === "research") return "Могу исследовать тему. Напиши вопрос — составлю план, выделю факты и сделаю вывод.";
    if (skillId === "writing") return "Готова писать. Укажи тему, стиль и объём — составлю текст.";
    return originalFallback(text, skillId);
  };

  const originalRun = window.KatarinaAgent.run.bind(window.KatarinaAgent);
  window.KatarinaAgent.run = async function(text, ctx) {
    const reply = await originalRun(text, ctx);
    if (window.KatarinaAvatar?.reactToText) window.KatarinaAvatar.reactToText(reply);
    return reply;
  };

  console.log("AI depth module loaded");
})();
