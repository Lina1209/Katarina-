/**
 * Творческие инструменты и улучшенная генерация промптов
 */
(() => {
  if (!window.KatarinaAgent) return;

  window.KatarinaAgent.registerTool("craftPrompt", (idea) => {
    return `Промпт для генерации:\n"${idea}, detailed, high quality, cinematic lighting, warm tones, 8k"\n\nВарианты стиля:\n• Реалистичный\n• Художественный\n• Минималистичный\n• Кинематографичный`;
  });

  window.KatarinaAgent.registerTool("creativeIdeas", (theme) => {
    return `Идеи по теме «${theme}»:\n1. Основная концепция\n2. Альтернативный взгляд\n3. Неожиданный поворот\n4. Минималистичный вариант\n5. Более детализированный подход`;
  });

  window.KatarinaAgent.registerTool("describeImage", (description) => {
    return `Описание изображения:\n${description}\n\nМожно усилить:\n• Композицию\n• Освещение\n• Цветовую палитру\n• Настроение`;
  });

  window.KatarinaSkills.register({
    id: "creative-tools",
    name: "Творческие инструменты",
    description: "Генерирует промпты, идеи и описания",
    version: "1.0",
    status: "active",
    keywords: ["промпт", "идея", "описание изображения", "творчество", "сгенерируй"]
  });

  console.log("Creative tools loaded");
})();
