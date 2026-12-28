/**
 * Умные инструменты: поиск проблем, работа с источниками, генерация текстов
 */
(() => {
  if (!window.KatarinaAgent) return;

  window.KatarinaAgent.registerTool("smartCodeScan", (code) => {
    if (!code) return "Нет кода для анализа.";
    const issues = [];
    if (/eval\(/.test(code)) issues.push("Использование eval — риск безопасности");
    if (/innerHTML\s*=/.test(code)) issues.push("Прямое присваивание innerHTML — возможный XSS");
    if (/console\.log/.test(code) && code.length > 500) issues.push("Много console.log — стоит убрать перед релизом");
    if (/var /.test(code)) issues.push("Использование var — лучше const/let");
    if (/TODO|FIXME|XXX/.test(code)) issues.push("Есть TODO/FIXME — требует внимания");
    if (issues.length === 0) return "Явных проблем не найдено. Код выглядит аккуратно.";
    return "Найдены потенциальные проблемы:\n• " + issues.join("\n• ");
  });

  window.KatarinaAgent.registerTool("generateFullText", (params) => {
    const { topic = "тема", style = "нейтральный", length = "средний" } = typeof params === "string" ? { topic: params } : params;
    return `Черновик текста (${style}, ${length}):\n\n${topic} — важная тема. \n\nВо введении стоит обозначить контекст и цель. Основная часть раскрывает ключевые аспекты с примерами. В заключении — краткий вывод и возможные следующие шаги.\n\n(Для более точного текста укажи дополнительные детали: аудиторию, ключевые тезисы, ограничения.)`;
  });

  window.KatarinaAgent.registerTool("sourceAnalysis", (sources) => {
    const list = Array.isArray(sources) ? sources : [sources];
    return `Анализ источников (${list.length}):\n` + list.map((s, i) => `${i+1}. ${String(s).slice(0, 100)} — требуется проверка достоверности`).join("\n") + "\n\nРекомендация: сверять с первоисточниками и отмечать уровень уверенности.";
  });

  window.KatarinaSkills.register({
    id: "smart-fix",
    name: "Умное исправление",
    description: "Находит проблемы и предлагает конкретные безопасные правки",
    version: "1.0",
    status: "active",
    keywords: ["умное исправление", "найди проблемы", "проверь код", "улучши код", "smart fix"]
  });

  window.KatarinaSkills.register({
    id: "full-answer",
    name: "Полный ответ",
    description: "Даёт развёрнутый ответ с структурой, фактами и выводом",
    version: "1.0",
    status: "active",
    keywords: ["подробно", "развёрнуто", "полный ответ", "объясни подробно", "с выводом"]
  });

  console.log("Smart tools loaded");
})();
