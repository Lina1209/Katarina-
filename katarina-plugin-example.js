(() => {
  if (!window.KatarinaAgent) {
    console.warn("Agent Core not loaded yet");
    return;
  }

  window.KatarinaAgent.registerTool("exampleAnalyzeText", (text) => {
    const words = text.split(/\s+/).length;
    const sentences = text.split(/[.!?]+/).filter(Boolean).length;
    return `Анализ: ${words} слов, примерно ${sentences} предложений. Тон: нейтральный.`;
  }, { description: "Подсчёт слов и предложений" });

  window.KatarinaSkills.register({
    id: "text-analyzer",
    name: "Анализатор текста",
    description: "Считает слова и даёт краткий разбор",
    version: "1.0",
    status: "active"
  });

  console.log("Example plugin loaded");
})();
