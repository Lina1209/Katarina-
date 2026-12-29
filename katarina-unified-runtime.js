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
    if (has(text, /сгенерируй промпт|создай промпт|напиши промпт|улучши промпт|промпт для|prompt/)) return "prompt-gen";
    if (has(text, /создай изображение|сгенерируй изображение|нарисуй|сделай.*изображени|генерац.*картин|создай картинку|сгенерируй картинку/)) return "image-generation";
    if (has(text, /найди в интернете|поищи в интернете|найди источники|свежие новости|что нового сегодня/)) return "web-search";
    if (has(text, /переведи|перевод на|translate/)) return "translate";
    if (has(text, /суммируй|кратко изложи|сделай краткую выжимку/)) return "summary";
    if (has(text, /проверь.*код|аудит.*код|найди.*ошибк|уязвимост|репозитор|github/)) return "code-audit";
    if (has(text, /рефактор|улучши код|оптимизируй код/)) return "refactor";
    if (has(text, /составь план|план действий|разбей на шаги|пошагово/)) return "planner";
    if (has(text, /ключевые слова|часто встречающиеся слова/)) return "keywords";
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

  const chatHistory = [];

  async function modelReply(text, skillId) {
    // Prefer the authenticated server-side AI provider; provider keys remain on the backend.
    if (window.KATARINA_AUTH?.isReady?.() && typeof window.KATARINA_AUTH.chat === "function") {
      try {
        const result = await window.KATARINA_AUTH.chat(text, chatHistory.slice(-20));
        const answer = String(result?.reply || "").trim();
        if (answer) {
          chatHistory.push({ role: "user", content: text }, { role: "assistant", content: answer });
          while (chatHistory.length > 40) chatHistory.shift();
          return answer;
        }
        throw new Error("Backend returned an empty answer");
      } catch (error) {
        console.warn("Katarina authenticated AI backend unavailable:", error);
      }
    }
    // getLocalModelReply closes over the page lexical model engine.
    // Reading window.localModelEngine would be incorrect because the page declares it with let.
    if (!document.getElementById("useLocalModel")?.checked) return null;
    if (typeof window.getLocalModelReply !== "function") return null;
    try {
      return await window.getLocalModelReply(text, true);
    } catch (error) {
      console.warn("Katarina local model request failed for skill:", skillId, error);
      return null;
    }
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
    if (["translate", "planner", "creative", "chat", "analytics", "code-audit", "refactor", "summary", "prompt-gen"].includes(task)) {
      try {
        const answer = await modelReply(text, task);
        if (answer) return answer;
      } catch (error) {
        console.warn("Katarina unified model route failed:", error);
      }
    }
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
