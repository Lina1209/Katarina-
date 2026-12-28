/**
 * Улучшенный GitHub-инспектор и поддержка модели
 */
(() => {
  if (!window.KatarinaAgent) return;

  window.KatarinaAgent.registerTool("repoOverview", (url) => {
    return `Обзор репозитория ${url}:\n• Структура (папки, ключевые файлы)\n• Основные технологии\n• Возможные точки улучшения\n• Рекомендации по безопасности и читаемости\nДля детального разбора пришли конкретные файлы или ссылку.`;
  });

  window.KatarinaAgent.registerTool("modelAdvice", () => {
    const preferred = window.KatarinaModelSelector?.getPreferred?.() || "Qwen 0.5B";
    return `Текущая предпочтительная модель: ${preferred}.\n• 0.5B — быстрее, меньше памяти\n• 1.5B — точнее ответы, требует больше VRAM\nПереключить можно в панели локальной модели.`;
  });

  window.KatarinaSkills.register({
    id: "inspector-boost",
    name: "Умный инспектор",
    description: "Делает обзор репозитория и даёт советы по модели",
    version: "1.0",
    status: "active",
    keywords: ["обзор репозитория", "что в проекте", "модель", "какая модель", "инспектор"]
  });

  console.log("Inspector & model boost loaded");
})();
