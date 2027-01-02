/**
 * Katarina Plugin: Creative Growth
 * Плагины для творческого развития модели
 */
(() => {
  if (!window.KatarinaSkills) {
    console.warn("Skills system not ready");
    return;
  }

  const creativePlugins = [
    {
      id: "color-harmony",
      name: "Гармония цвета",
      description: "Предлагает гармоничные цветовые сочетания",
      keywords: ["цвета", "гармония", "сочетание", "палитра для"]
    },
    {
      id: "composition-tips",
      name: "Советы по композиции",
      description: "Подсказывает принципы композиции",
      keywords: ["композиция", "как расположить", "баланс", "кадр"]
    },
    {
      id: "story-seed",
      name: "Зерно истории",
      description: "Генерирует короткие сюжетные завязки",
      keywords: ["история", "сюжет", "завязка", "рассказ про"]
    }
  ];

  creativePlugins.forEach(p => {
    window.KatarinaSkills.register({
      ...p,
      version: "1.0",
      status: "active"
    });
  });

  if (window.KatarinaAgent?.registerTool) {
    window.KatarinaAgent.registerTool("colorHarmony", (base) => {
      return "Гармоничные сочетания к «" + base + "»:\n• Аналогичные (соседние по кругу)\n• Комплементарные (противоположные)\n• Триадные (равноудалённые)\n• Монохромные (оттенки одного)";
    });
  }

  console.info("Creative Growth plugins loaded");
})();
