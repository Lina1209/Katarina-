/**
 * Katarina Agent Core (улучшенная версия)
 * Модульный агент с навыками, инструментами и саморазвитием.
 * Локальная модель (если загружена) используется с приоритетом.
 */
(() => {
  "use strict";

  const STORAGE_SKILLS = "katarina-skills-v1";
  const STORAGE_FEEDBACK = "katarina-feedback-v1";

  class SkillRegistry {
    constructor() {
      this.skills = new Map();
      this.load();
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_SKILLS);
        if (raw) JSON.parse(raw).forEach(s => this.skills.set(s.id, s));
      } catch (e) { console.warn("Skills load failed", e); }
      if (!this.skills.has("chat")) this.register({ id: "chat", name: "Диалог", version: "1.0", status: "active" });
    }

    register(skill) {
      skill.createdAt = skill.createdAt || new Date().toISOString();
      skill.version = skill.version || "1.0.0";
      skill.status = skill.status || "active";
      this.skills.set(skill.id, skill);
      this.save();
      return skill;
    }

    save() {
      const arr = Array.from(this.skills.values()).map(({ handler, ...rest }) => rest);
      localStorage.setItem(STORAGE_SKILLS, JSON.stringify(arr));
    }

    get(id) { return this.skills.get(id); }
    list() { return Array.from(this.skills.values()); }

    proposeFromFeedback(text) {
      const id = "skill-" + Date.now();
      return {
        id,
        name: "Навык из обратной связи",
        description: String(text).slice(0, 240),
        version: "0.1-proposed",
        status: "proposed",
        source: "user-feedback"
      };
    }

    approve(id) {
      const s = this.skills.get(id);
      if (s) {
        s.status = "active";
        const v = parseFloat(s.version) || 1;
        s.version = (v + 0.1).toFixed(1);
        this.save();
      }
    }
  }

  class AgentCore {
    constructor() {
      this.registry = new SkillRegistry();
      this.memory = [];
      this.tools = new Map();
    }

    registerTool(name, fn, schema = {}) {
      this.tools.set(name, { fn, schema, name });
    }

    selectSkill(text) {
      const lower = String(text || "").toLowerCase();
      const skills = this.registry.list().filter(s => s.status === "active" && s.keywords);
      for (const s of skills) {
        if (s.keywords && s.keywords.some(k => lower.includes(k))) return s.id;
      }
      if (/github|репозитор|аудит|ошибк|баг|код/.test(lower)) return "code-audit";
      if (/план|шаги|как сделать|разработай/.test(lower)) return "planner";
      if (/анализ|сводка|сравни|отчёт/.test(lower)) return "analytics";
      if (/идея|рисунок|палитр|композиция|стиль/.test(lower)) return "creative";
      if (/фото|изображение|картинк|опиши фото/.test(lower)) return "image";
      if (/перевед|перевод|translate|на английский|на русский/.test(lower)) return "translate";
      if (/промпт|prompt|сгенерируй промпт/.test(lower)) return "prompt-gen";
      return "chat";
    }

    async run(userText, context = {}) {
      const skillId = this.selectSkill(userText);
      const reply = await this.generate(userText, skillId, context);
      this.memory.push({ role: "user", content: userText }, { role: "assistant", content: reply });
      this.memory = this.memory.slice(-40);
      return reply;
    }

    async generate(text, skillId, context) {
      if (window.localModelEngine && document.getElementById("useLocalModel")?.checked) {
        try {
          const system = `Ты Катарина — интеллектуальная творческая помощница Мастерской. Отвечай по-русски, честно, по существу. Не выдумывай факты. Активный навык: ${skillId}.`;
          const messages = [
            { role: "system", content: system },
            ...this.memory.slice(-10),
            { role: "user", content: text }
          ];
          const result = await window.localModelEngine.chat.completions.create({
            messages,
            temperature: 0.7,
            max_tokens: 500
          });
          const answer = result?.choices?.[0]?.message?.content?.trim();
          if (answer) return answer;
        } catch (e) {
          console.warn("Local model failed, falling back:", e);
        }
      }
      return this.fallback(text, skillId);
    }

    fallback(text, skillId) {
      if (skillId === "code-audit") return "Могу провести аудит. Пришли ссылку на GitHub или вставь фрагмент кода — я разберу структуру, возможные ошибки и предложу улучшения.";
      if (skillId === "planner") return "Давай разобьём задачу на шаги. Опиши цель — я предложу безопасную последовательность действий.";
      if (skillId === "analytics") return "Готова к анализу. Пришли данные, текст или описание — я выделю ключевые моменты и сделаю сводку.";
      if (skillId === "creative") return "С удовольствием помогу с идеей для работы. Расскажи тему или настроение — предложу палитру, композицию или направление.";
      if (skillId === "image") return "Могу помочь с изображением. Опиши, что на фото, или пришли файл — я предложу описание, композицию или идеи по обработке.";
      if (skillId === "translate") return "Готова перевести. Напиши текст и укажи язык (например: «переведи на английский: ...»).";
      if (skillId === "prompt-gen") return "Могу составить промпт. Опиши тему или стиль — я предложу вариант для генерации изображения или текста.";
      return "Я здесь и готова помочь. Можешь поговорить, попросить анализ, план, идею, перевод или проверить проект.";
    }

    learn(feedback) {
      const list = JSON.parse(localStorage.getItem(STORAGE_FEEDBACK) || "[]");
      list.push({ ts: Date.now(), text: String(feedback).slice(0, 500) });
      localStorage.setItem(STORAGE_FEEDBACK, JSON.stringify(list.slice(-60)));
      const proposal = this.registry.proposeFromFeedback(feedback);
      this.registry.register(proposal);
      return proposal;
    }
  }

  window.KatarinaAgent = new AgentCore();
  window.KatarinaSkills = window.KatarinaAgent.registry;
  console.log("Katarina Agent Core loaded. Skills:", window.KatarinaSkills.list().map(s => s.id));
})();
