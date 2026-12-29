/**
 * Unified Katarina runtime: connects the registered skills/tools to the main chat.
 * Honest capability routing: never claims that image generation or web search ran
 * unless a real provider is configured.
 */
(() => {
  "use strict";
  const norm = value => String(value || "").trim();
  const has = (text, re) => re.test(norm(text).toLocaleLowerCase("ru-RU"));

  function classify(text) {
    if (has(text, /создай|сгенерируй|нарисуй|сделай.*изображени|генерац.*картин/)) return "image-generation";
    if (has(text, /найди в интернете|поищи в интернете|найди источники|свежие новости|что нового сегодня/)) return "web-search";
    if (has(text, /переведи|перевод на|translate/)) return "translate";
    if (has(text, /суммируй|кратко изложи|сделай краткую выжимку/)) return "summary";
    if (has(text, /проверь.*код|аудит.*код|найди.*ошибк|уязвимост|репозитор|github/)) return "code-audit";
    if (has(text, /рефактор|улучши код|оптимизируй код/)) return "refactor";
    if (has(text, /составь план|план действий|разбей на шаги|пошагово/)) return "planner";
    if (has(text, /ключевые слова|часто встречающиеся слова/)) return "keywords";
    if (has(text, /промпт|prompt/)) return "prompt-gen";
    if (has(text, /посчитай слова|анализ текста|сколько слов/)) return "text-analysis";
    if (has(text, /статус модели|состояние модели|модель загружена/)) return "model-status";
    return "chat";
  }

  function runTool(name, input) {
    const tool = window.KatarinaAgent?.tools?.get(name);
    if (!tool || typeof tool.fn !== "function") return null;
    try { return String(tool.fn(input)); }
    catch (error) {
      console.warn("Katarina tool failed:", name, error);
      return "Инструмент «" + name + "» завершился с ошибкой. Я не буду выдавать непроверенный результат.";
    }
  }

  async function modelReply(text, skillId) {
    const engine = window.localModelEngine;
    if (!engine || !document.getElementById("useLocalModel")?.checked) return null;
    const system = [
      "Ты Катарина — русскоязычная помощница. Отвечай естественно, содержательно и по запросу.",
      "Не утверждай, что выполнила поиск, создала изображение, открыла сайт или изменила файлы, если соответствующий инструмент реально не запускался.",
      "Если данных недостаточно — задай один конкретный уточняющий вопрос. Отделяй факты от предположений.",
      "Текущий навык: " + skillId
    ].join("\n");
    const history = (window.KatarinaAgent?.memory || []).slice(-12);
    const result = await engine.chat.completions.create({
      messages: [{role:"system",content:system}, ...history, {role:"user",content:text}],
      temperature: 0.65,
      max_tokens: 700
    });
    const answer = result?.choices?.[0]?.message?.content?.trim();
    if (answer) {
      if (window.KatarinaAgent) {
        window.KatarinaAgent.memory.push({role:"user",content:text},{role:"assistant",content:answer});
        window.KatarinaAgent.memory = window.KatarinaAgent.memory.slice(-40);
      }
      return answer;
    }
    return null;
  }

  async function respond(text) {
    const task = classify(text);
    const exactTools = {
      summary: ["summarize", text],
      keywords: ["extractKeywords", text],
      "text-analysis": ["analyzeText", text],
      "prompt-gen": ["generatePrompt", text],
      "model-status": ["modelStatus", null]
    };
    if (task === "image-generation") {
      return "Я поняла, что ты хочешь именно готовое изображение. Сейчас в проекте подключён только помощник по составлению промптов, а настоящий сервис генерации изображений ещё не подключён. Я могу подготовить точный промпт, но не буду притворяться, что картинка уже создана.";
    }
    if (task === "web-search") {
      return "Я распознала запрос на поиск в интернете. Универсальный веб-поиск пока не подключён к моему основному чату, поэтому я не могу честно выдать свежие результаты и источники. Сейчас доступны только отдельные встроенные запросы, например погода и курсы валют.";
    }
    const containsCode = text.includes("```") || /\b(function|const|let|class|import|export|def)\s+[\w$]+|<script[\s>]/i.test(text);
    if (exactTools[task]) {
      const [toolName, input] = exactTools[task];
      const result = runTool(toolName, input);
      if (result) return result;
    }
    if (containsCode && task === "code-audit") {
      const result = runTool("smartCodeScan", text);
      if (result) return result;
    }
    if (containsCode && task === "refactor") {
      const result = runTool("suggestRefactor", text);
      if (result) return result;
    }
    if (task === "translate" || task === "planner" || task === "creative" || task === "chat" || task === "analytics" || task === "code-audit" || task === "refactor") {
      try {
        const answer = await modelReply(text, task);
        if (answer) return answer;
      } catch (error) {
        console.warn("Katarina unified model route failed:", error);
      }
    }
    if (task === "prompt-gen") {
      const result = runTool("generatePrompt", text);
      if (result) return result;
    }
    if (typeof window.freeLocalReply === "function") return window.freeLocalReply(text);
    return "Я пока работаю в ограниченном бесплатном режиме. Для этой задачи нужен подключённый языковой или специализированный инструмент.";
  }

  window.KatarinaRuntime = { respond, classify };
  console.info("Katarina unified runtime ready");
})();
