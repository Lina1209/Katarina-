/**
 * Продвинутые возможности Катарины
 */
(() => {
  if (!window.KatarinaAgent) return;

  window.KatarinaAgent.registerTool("compareOptions", (options) => {
    const list = Array.isArray(options) ? options : String(options).split(",").map(s => s.trim());
    return `Сравнение вариантов (${list.length}):\n` + list.map((o, i) => `${i+1}. ${o} — плюсы / минусы / когда выбирать`).join("\n") + "\n\nРекомендация зависит от приоритетов (скорость, качество, простота, безопасность).";
  });

  window.KatarinaAgent.registerTool("checklist", (task) => {
    return `Чеклист для «${task}»:\n☐ Уточнить цель и критерии готовности\n☐ Собрать необходимые данные/файлы\n☐ Выполнить основной шаг\n☐ Проверить результат\n☐ Задокументировать\n☐ Подготовить откат (если нужно)`;
  });

  window.KatarinaAgent.registerTool("riskAssessment", (action) => {
    return `Оценка рисков для действия «${action}»:\n• Низкий риск: обратимые изменения, локальные правки\n• Средний риск: затрагивает несколько файлов, требует тестов\n• Высокий риск: изменения в критичных местах, нет простого отката\nРекомендация: начинать с самого безопасного варианта.`;
  });

  window.KatarinaSkills.register({
    id: "advanced-analysis",
    name: "Продвинутый анализ",
    description: "Сравнивает варианты, строит чеклисты, оценивает риски",
    version: "1.0",
    status: "active",
    keywords: ["сравни", "чеклист", "риски", "варианты", "что лучше", "оценка"]
  });

  console.log("Advanced capabilities loaded");
})();
