/**
 * Katarina Evolution Pack
 * Новые скины, плагины и навыки для развития модели
 */
(() => {
  "use strict";

  const EXTRA_SKINS = {
    ink: { name: "Чернила", bg: "#100e16", gold: "#d4b483", cream: "#f4ecdf" },
    copper: { name: "Медь", bg: "#1a120e", gold: "#c9853a", cream: "#f3ead7" },
    stone: { name: "Камень", bg: "#141210", gold: "#a39886", cream: "#efe6d6" },
    soft: { name: "Мягкий", bg: "#1e1a16", gold: "#c4a574", cream: "#fbf7f0" }
  };

  function extendSkins() {
    if (!window.applyKatarinaSkin) return;
    Object.assign(window.KATARINA_SKINS = window.KATARINA_SKINS || {}, EXTRA_SKINS);
  }

  function registerEvolutionPlugins() {
    if (!window.KatarinaSkills) return;

    const plugins = [
      {
        id: "mood-reflect",
        name: "Отражение настроения",
        description: "Подстраивает тон ответа под эмоцию пользователя",
        keywords: ["грустно", "радостно", "злюсь", "устал", "вдохновение"]
      },
      {
        id: "style-guide",
        name: "Гид по стилю",
        description: "Предлагает стилистические направления для работы",
        keywords: ["стиль", "направление", "эстетика", "как оформить"]
      },
      {
        id: "progress-tracker",
        name: "Трекер прогресса",
        description: "Помогает отслеживать этапы творческого проекта",
        keywords: ["прогресс", "этап", "что дальше", "план развития"]
      },
      {
        id: "reference-suggest",
        name: "Референсы",
        description: "Предлагает направления для поиска референсов",
        keywords: ["референс", "пример", "похоже на", "вдохновение"]
      }
    ];

    plugins.forEach(p => {
      window.KatarinaSkills.register({
        ...p,
        version: "1.0",
        status: "active"
      });
    });

    if (window.KatarinaAgent?.registerTool) {
      window.KatarinaAgent.registerTool("suggestStyle", (theme) => {
        return "Стилистические направления для «" + theme + "»:\n• Тихая литературная — тёплые тона, много воздуха\n• Каменная графика — резкие формы, минимум цвета\n• Мягкий импрессионизм — размытые границы, свет\n• Современный минимализм — один акцент, чистый фон";
      });

      window.KatarinaAgent.registerTool("trackProgress", (project) => {
        return "Этапы для «" + project + "»:\n1. Идея и настроение\n2. Первые наброски / структура\n3. Проработка деталей\n4. Финальная сборка\n5. Рефлексия и улучшения";
      });
    }
  }

  function enhanceAvatar() {
    const avatar = document.getElementById("avatar");
    if (!avatar) return;
    const emotions = ["calm", "focused", "inspired", "thoughtful"];
    const observer = new MutationObserver(() => {
      const last = document.querySelector(".msg.katarina:last-child");
      if (!last) return;
      const text = last.textContent.toLowerCase();
      emotions.forEach(e => avatar.classList.remove("emotion-" + e));
      if (/идея|вдохнов/.test(text)) avatar.classList.add("emotion-inspired");
      else if (/думаю|размышл/.test(text)) avatar.classList.add("emotion-thoughtful");
      else if (/план|этап/.test(text)) avatar.classList.add("emotion-focused");
      else avatar.classList.add("emotion-calm");
    });
    const messages = document.getElementById("messages");
    if (messages) observer.observe(messages, { childList: true });
  }

  function init() {
    extendSkins();
    registerEvolutionPlugins();
    enhanceAvatar();
    console.info("Katarina Evolution Pack loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
