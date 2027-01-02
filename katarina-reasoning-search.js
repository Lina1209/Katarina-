/**
 * Katarina Reasoning & Search
 * Размышление, поиск, анализ и выбор релевантной информации
 */
(() => {
  "use strict";

  function think(query) {
    return [
      "Понять запрос: что именно нужно?",
      "Определить тип: факт, мнение, идея, план, анализ?",
      "Вспомнить связанное из памяти",
      "Выделить ключевые критерии выбора",
      "Сформулировать ответ с обоснованием"
    ];
  }

  function detectIntent(text) {
    const t = (text || "").toLowerCase();
    if (/что такое|кто такой|когда|где/.test(t)) return "факт";
    if (/как сделать|как нарисовать|как написать/.test(t)) return "инструкция";
    if (/идея|предложи|варианты/.test(t)) return "генерация";
    if (/анализ|разбери|сравни/.test(t)) return "анализ";
    if (/план|этапы|структура/.test(t)) return "планирование";
    return "диалог";
  }

  function extractKeyPoints(text) {
    const words = (text || "").toLowerCase().split(/\s+/).filter(w => w.length > 4);
    return [...new Set(words)].slice(0, 5);
  }

  async function searchAndAnalyze(query) {
    return {
      query,
      intent: detectIntent(query),
      keyPoints: extractKeyPoints(query),
      suggestions: generateSuggestions(query)
    };
  }

  function generateSuggestions(query) {
    const intent = detectIntent(query);
    const map = {
      "факт": "Могу дать краткое определение и ключевые детали.",
      "инструкция": "Могу разбить на шаги с пояснениями.",
      "генерация": "Могу предложить несколько направлений с обоснованием.",
      "анализ": "Могу выделить плюсы, минусы и возможные улучшения.",
      "планирование": "Могу предложить этапы и критерии готовности."
    };
    return map[intent] || "Могу помочь уточнить и структурировать.";
  }

  function rememberContext(text) {
    if (!window.KatarinaMemoryV2) return;
    const intent = detectIntent(text);
    if (intent !== "диалог") {
      window.KatarinaMemoryV2.add?.({
        text: "Запрос (" + intent + "): " + (text || "").slice(0, 120),
        tags: ["context", intent],
        source: "reasoning"
      });
    }
  }

  function formatResponse(query, content) {
    const intent = detectIntent(query);
    if (intent === "анализ") return "Разбор:\n" + content + "\n\nКлючевые моменты выделены для удобства.";
    if (intent === "планирование") return "План:\n" + content + "\n\nМожешь сказать, какой этап хочешь разобрать подробнее.";
    return content;
  }

  function enhanceRuntime() {
    const original = window.KatarinaRuntime?.respond;
    if (!original) return;
    window.KatarinaRuntime.respond = async function(text) {
      rememberContext(text);
      const analysis = await searchAndAnalyze(text);
      const result = await original.call(this, text);
      return formatResponse(text, result || analysis.suggestions);
    };
  }

  function registerReasoningSkills() {
    if (!window.KatarinaSkills) return;
    window.KatarinaSkills.register({
      id: "reasoning",
      name: "Размышление",
      description: "Пошаговый разбор запроса перед ответом",
      keywords: ["подумай", "размысли", "как ты поняла", "логика"],
      version: "1.0",
      status: "active"
    });
    window.KatarinaSkills.register({
      id: "info-select",
      name: "Выбор информации",
      description: "Отбирает релевантное и отбрасывает лишнее",
      keywords: ["выбери", "самое важное", "суть", "кратко"],
      version: "1.0",
      status: "active"
    });
  }

  function init() {
    registerReasoningSkills();
    enhanceRuntime();
    console.info("Katarina Reasoning & Search loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.KatarinaReasoning = { think, searchAndAnalyze, detectIntent };
})();
