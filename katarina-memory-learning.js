/**
 * Улучшенная память и самообучение
 */
(() => {
  if (!window.KatarinaAgent || !window.KatarinaMemory) return;

  window.KatarinaMemory.search = function(query) {
    const q = query.toLowerCase();
    const facts = this.listFacts?.() || [];
    return facts.filter(f => (f.text || "").toLowerCase().includes(q)).slice(0, 8);
  };

  window.KatarinaAgent.suggestMemory = function(text) {
    const lower = text.toLowerCase();
    const triggers = ["моё имя", "я люблю", "запомни", "это важно", "мой проект", "я работаю над"];
    if (triggers.some(t => lower.includes(t))) {
      return "Хочешь, я запомню это? (напиши «да» или «запомни»)";
    }
    return null;
  };

  window.KatarinaAgent.learnFromInteraction = function(userText, reply, wasUseful = true) {
    if (wasUseful) {
      const feedback = `Полезный ответ на: "${userText.slice(0, 80)}"`;
      this.learn(feedback);
    }
  };

  window.KatarinaSkills.register({
    id: "memory-tools",
    name: "Работа с памятью",
    description: "Ищет в памяти, предлагает сохранение, учится на взаимодействиях",
    version: "1.0",
    status: "active",
    keywords: ["помнишь", "что ты знаешь", "запомни", "память", "вспомни"]
  });

  console.log("Memory & learning improvements loaded");
})();
