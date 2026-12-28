/**
 * Дополнительные навыки Катарины (v2)
 * + новые: summary, refactor-suggest, memory-recall, model-status
 */
(() => {
  if (!window.KatarinaAgent || !window.KatarinaSkills) {
    console.warn("Skills extra: Agent Core not ready");
    return;
  }

  const skills = [
    { id: "code-audit", name: "Аудит кода", version: "1.3", keywords: ["аудит","ошибк","баг","код","проверь","репозитор","github","inspect"] },
    { id: "planner", name: "Планировщик", version: "1.2", keywords: ["план","шаги","как сделать","разработай","создай","пошагово"] },
    { id: "analytics", name: "Аналитика", version: "1.2", keywords: ["анализ","сводка","сравни","статистик","отчёт","данные"] },
    { id: "creative", name: "Творческий помощник", version: "1.2", keywords: ["идея","рисунок","палитр","композиция","стиль","искусство","эскиз"] },
    { id: "image", name: "Изображения", version: "1.1", keywords: ["фото","изображение","картинк","опиши","что на фото","анализ фото"] },
    { id: "translate", name: "Перевод", version: "1.1", keywords: ["перевед","перевод","на английский","на русский","translate"] },
    { id: "prompt-gen", name: "Генератор промптов", version: "1.1", keywords: ["промпт","prompt","запрос для","сгенерируй промпт","улучши промпт"] },
    { id: "summary", name: "Суммаризация", version: "1.0", keywords: ["суммир","кратко","сожми","основные мысли","tl;dr"] },
    { id: "refactor", name: "Рефакторинг", version: "1.0", keywords: ["рефактор","улучши код","оптимизир","перепиши","чище"] },
    { id: "memory-recall", name: "Память", version: "1.0", keywords: ["помнишь","что я говорил","напомни","из памяти","заметки"] },
    { id: "model-status", name: "Статус модели", version: "1.0", keywords: ["модель","webllm","локальн","загружен","gpu","память модели"] }
  ];

  skills.forEach(s => {
    window.KatarinaSkills.register({
      ...s,
      description: s.name + " — улучшенный навык v2",
      status: "active"
    });
  });

  window.KatarinaAgent.registerTool("summarize", (text) => {
    if (!text) return "Нет текста.";
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10).slice(0, 3);
    return "Кратко:\n• " + sentences.join("\n• ");
  });

  window.KatarinaAgent.registerTool("suggestRefactor", (code) => {
    if (!code) return "Нет кода.";
    const tips = [];
    if (code.length > 2000) tips.push("Разбить на меньшие функции");
    if (/var /.test(code)) tips.push("Заменить var на const/let");
    if (/console\.log/.test(code)) tips.push("Убрать отладочные console.log перед релизом");
    return "Предложения по рефакторингу:\n• " + (tips.join("\n• ") || "Код выглядит аккуратно");
  });

  window.KatarinaAgent.registerTool("modelStatus", () => {
    const engine = !!window.localModelEngine;
    const checkbox = document.getElementById("useLocalModel")?.checked;
    return `Локальная модель: ${engine ? "загружена" : "не загружена"}\nИспользуется для ответов: ${checkbox ? "да" : "нет"}`;
  });

  console.log("Skills v2 registered. Total:", window.KatarinaSkills.list().length);
})();
