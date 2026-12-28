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
        if (raw) {
          const data = JSON.parse(raw);
          data.forEach(s => this.skills.set(s.id, s));
        }
      } catch (e) { console.warn("Skills load failed", e); }
      if (!this.skills.has("chat")) this.register({ id: "chat", name: "Диалог", version: "1.0", description: "Базовый разговор" });
      if (!this.skills.has("analyze")) this.register({ id: "analyze", name: "Анализ", version: "1.0", description: "Разбор задач, кода, текстов" });
      if (!this.skills.has("github")) this.register({ id: "github", name: "GitHub Inspector", version: "1.0", description: "Чтение публичных репозиториев" });
    }

    register(skill) {
      skill.createdAt = skill.createdAt || new Date().toISOString();
      skill.version = skill.version || "1.0.0";
      this.skills.set(skill.id, skill);
      this.save();
      return skill;
    }

    save() {
      const arr = Array.from(this.skills.values()).map(s => ({ ...s, handler: undefined }));
      localStorage.setItem(STORAGE_SKILLS, JSON.stringify(arr));
    }

    get(id) { return this.skills.get(id); }
    list() { return Array.from(this.skills.values()); }

    proposeFromFeedback(feedbackText) {
      const id = "skill-" + Date.now();
      const proposal = {
        id,
        name: "Навык из обратной связи",
        description: feedbackText.slice(0, 200),
        version: "0.1-proposed",
        status: "proposed",
        source: "user-feedback"
      };
      return proposal;
    }

    approve(id) {
      const s = this.skills.get(id);
      if (s) {
        s.status = "active";
        s.version = (parseFloat(s.version) + 0.1).toFixed(1);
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
      this.tools.set(name, { fn, schema });
    }

    async run(userText, context = {}) {
      const skill = this.selectSkill(userText);
      const reply = await this.generate(userText, skill, context);
      this.memory.push({ role: "user", content: userText }, { role: "assistant", content: reply });
      this.memory = this.memory.slice(-30);
      return reply;
    }

    selectSkill(text) {
      const lower = text.toLowerCase();
      if (lower.includes("github") || lower.includes("репозитор") || lower.includes("аудит")) return "github";
      if (lower.includes("анализ") || lower.includes("проверь") || lower.includes("ошибк")) return "analyze";
      return "chat";
    }

    async generate(text, skillId, context) {
      if (window.localModelEngine && window.useLocalModel) {
        try {
          const messages = [
            { role: "system", content: "Ты Катарина, интеллектуальная помощница. Отвечай честно, используй навыки, не выдумывай. Навык: " + skillId },
            ...this.memory.slice(-8),
            { role: "user", content: text }
          ];
          const res = await window.localModelEngine.chat.completions.create({ messages, max_tokens: 400, temperature: 0.7 });
          return res.choices[0].message.content.trim();
        } catch (e) { console.warn(e); }
      }
      return this.fallback(text, skillId);
    }

    fallback(text, skillId) {
      if (skillId === "github") return "Могу просмотреть публичный GitHub-репозиторий. Пришли ссылку вида https://github.com/owner/repo";
      if (skillId === "analyze") return "Давай разберём. Опиши задачу или приложи файл/код — я разложу по шагам и найду возможные проблемы.";
      return "Я здесь. Расскажи, что нужно — поговорю, проанализирую, помогу с проектом или просто поддержу.";
    }

    learn(feedback) {
      const proposals = JSON.parse(localStorage.getItem(STORAGE_FEEDBACK) || "[]");
      proposals.push({ ts: Date.now(), text: feedback });
      localStorage.setItem(STORAGE_FEEDBACK, JSON.stringify(proposals.slice(-50)));
      const proposal = this.registry.proposeFromFeedback(feedback);
      this.registry.register(proposal);
      return proposal;
    }
  }

  window.KatarinaAgent = new AgentCore();
  window.KatarinaSkills = window.KatarinaAgent.registry;

  console.log("Katarina Agent Core loaded. Skills:", window.KatarinaSkills.list().map(s => s.id));
})();
