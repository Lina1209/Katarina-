/**
 * Katarina Memory Logic
 * Улучшенная логика памяти и связывания фактов
 */
(() => {
  "use strict";

  function linkFacts(newFact) {
    if (!window.KatarinaMemoryV2?.getFacts) return [];
    const facts = window.KatarinaMemoryV2.getFacts();
    return facts.filter(f =>
      f.text && newFact &&
      f.text.toLowerCase().split(/\s+/).some(w =>
        w.length > 4 && newFact.toLowerCase().includes(w)
      )
    ).slice(0, 3);
  }

  function summarizeMemory() {
    if (!window.KatarinaMemoryV2?.getFacts) return "Память пуста.";
    const facts = window.KatarinaMemoryV2.getFacts();
    if (!facts.length) return "Пока нет сохранённых фактов.";
    const recent = facts.slice(-5).map(f => "• " + (f.text || "").slice(0, 80));
    return "Последние факты:\n" + recent.join("\n");
  }

  function registerMemoryLogic() {
    if (!window.KatarinaSkills) return;

    window.KatarinaSkills.register({
      id: "memory-link",
      name: "Связь фактов",
      description: "Находит связанные факты в памяти",
      keywords: ["что связано", "вспомни похожее", "связанные факты"],
      version: "1.0",
      status: "active"
    });

    if (window.KatarinaAgent?.registerTool) {
      window.KatarinaAgent.registerTool("summarizeMemory", () => summarizeMemory());
      window.KatarinaAgent.registerTool("linkFacts", (text) => {
        const related = linkFacts(text);
        if (!related.length) return "Похожих фактов не нашла.";
        return "Связанные факты:\n" + related.map(f => "• " + f.text).join("\n");
      });
    }
  }

  function init() {
    registerMemoryLogic();
    console.info("Katarina Memory Logic loaded");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
