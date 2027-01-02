/**
 * Katarina Skins Extended
 * Дополнительные скины для аватара
 */
(() => {
  const EXTRA = {
    ink: { name: "Чернила", bg: "#100e16", gold: "#d4b483", cream: "#f4ecdf" },
    copper: { name: "Медь", bg: "#1a120e", gold: "#c9853a", cream: "#f3ead7" },
    stone: { name: "Камень", bg: "#141210", gold: "#a39886", cream: "#efe6d6" },
    soft: { name: "Мягкий свет", bg: "#1e1a16", gold: "#c4a574", cream: "#fbf7f0" },
    nightwood: { name: "Ночное дерево", bg: "#0f0c0a", gold: "#b8956a", cream: "#e8dfd0" }
  };

  function addExtraSkins() {
    const container = document.getElementById("skinButtons");
    if (!container) return;

    Object.entries(EXTRA).forEach(([id, skin]) => {
      if (container.querySelector(`[data-skin="${id}"]`)) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "skin-btn";
      btn.dataset.skin = id;
      btn.textContent = skin.name;
      btn.style.background = skin.gold;
      btn.style.color = skin.bg;
      btn.style.margin = "4px";
      btn.onclick = () => {
        document.documentElement.style.setProperty("--bg", skin.bg);
        document.documentElement.style.setProperty("--gold", skin.gold);
        document.documentElement.style.setProperty("--cream", skin.cream);
        localStorage.setItem("katarina-skin", id);
        document.querySelectorAll(".skin-btn").forEach(b =>
          b.classList.toggle("active", b.dataset.skin === id)
        );
      };
      container.appendChild(btn);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(addExtraSkins, 300));
  } else {
    setTimeout(addExtraSkins, 300);
  }
})();
