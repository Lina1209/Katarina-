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
    version: "1.2",
    status: "active",
    keywords: ["аудит", "ошибк", "баг", "код", "проверь", "репозитор", "github"]
  });

  window.KatarinaSkills.register({
    id: "planner",
    name: "Планировщик",
    description: "Разбивает сложные задачи на безопасные последовательные шаги",
    version: "1.1",
    status: "active",
    keywords: ["план", "шаги", "как сделать", "разработай", "создай", "пошагово"]
  });

  window.KatarinaSkills.register({
    id: "analytics",
    name: "Аналитика",
    description: "Собирает факты, выделяет ключевые моменты, сравнивает варианты",
    version: "1.1",
    status: "active",
    keywords: ["анализ", "сводка", "сравни", "статистик", "отчёт", "данные"]
  });

  window.KatarinaSkills.register({
    id: "creative",
    name: "Творческий помощник",
    description: "Идеи для рисунков, композиции, палитр, описаний работ",
    version: "1.1",
    status: "active",
    keywords: ["идея", "рисунок", "палитр", "композиция", "стиль", "искусство", "эскиз"]
  });

  window.KatarinaSkills.register({
    id: "image",
    name: "Изображения",
    description: "Анализ фото, описание, идеи по обработке и композиции",
    version: "1.0",
    status: "active",
    keywords: ["фото", "изображение", "картинк", "опиши", "что на фото", "анализ фото"]
  });

  window.KatarinaSkills.register({
    id: "translate",
    name: "Перевод",
    description: "Перевод текстов между языками с сохранением смысла и стиля",
    version: "1.0",
    status: "active",
    keywords: ["перевед", "перевод", "на английский", "на русский", "translate"]
  });

  window.KatarinaSkills.register({
    id: "prompt-gen",
    name: "Генератор промптов",
    description: "Создаёт и улучшает промпты для нейросетей и генерации изображений",
    version: "1.0",
    status: "active",
    keywords: ["промпт", "prompt", "запрос для", "сгенерируй промпт", "улучши промпт"]
  });

  window.KatarinaAgent.registerTool("analyzeText", (text) => {
    if (!text) return "Нет текста для анализа.";
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    const sentences = text.split(/[.!?]+/).filter(s => s.trim()).length;
    const hasCode = /function|const |let |class |import |def /.test(text);
    return `Анализ текста:\n• Слов: ${words}\n• Предложений: ~${sentences}\n• Похоже на код: ${hasCode ? "да" : "нет"}\n• Длина: ${text.length} символов.`;
  });

  window.KatarinaAgent.registerTool("extractKeywords", (text) => {
    const stop = new Set(["и", "в", "на", "с", "по", "для", "это", "как", "что", "не", "а", "но", "the", "and", "for", "with"]);
    const words = (text || "").toLowerCase().match(/[а-яёa-z0-9]{4,}/gi) || [];
    const freq = {};
    words.forEach(w => { if (!stop.has(w)) freq[w] = (freq[w] || 0) + 1; });
    const top = Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0, 8).map(([w,c]) => `${w} (${c})`);
    return "Ключевые слова: " + (top.join(", ") || "не найдены");
  });

  window.KatarinaAgent.registerTool("generatePrompt", (topic) => {
    return `Промпт для изображения:\n"${topic}, high quality, detailed, soft lighting, artistic, warm tones, professional composition, 8k"\n\nПромпт для текста:\n"Опиши подробно и вдохновляюще: ${topic}. Используй живой язык, без клише."`;
  });

  console.log("Extra skills registered:", window.KatarinaSkills.list().map(s => s.id));
})();
