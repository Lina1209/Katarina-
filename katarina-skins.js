(() => {
  const SKINS = {
    classic: { name: "Классика", bg: "#0e0c0a", gold: "#c4a574", cream: "#efe6d6" },
    parchment: { name: "Пергамент", bg: "#1a1610", gold: "#d4b483", cream: "#f3ead7" },
    night: { name: "Ночь", bg: "#07060a", gold: "#a894d0", cream: "#e8e0f0" },
    warm: { name: "Тёплое дерево", bg: "#2B1D10", gold: "#F4C97A", cream: "#F4E8D0" }
  };

  function applySkin(id) {
    const skin = SKINS[id] || SKINS.classic;
    document.documentElement.style.setProperty("--bg", skin.bg);
    document.documentElement.style.setProperty("--gold", skin.gold);
    document.documentElement.style.setProperty("--cream", skin.cream);
    localStorage.setItem("katarina-skin", id);
    document.querySelectorAll(".skin-btn").forEach(b => b.classList.toggle("active", b.dataset.skin === id));
  }

  function renderSkinPicker() {
    let panel = document.getElementById("skinPicker");
    if (!panel) {
      panel = document.createElement("details");
      panel.id = "skinPicker";
      panel.className = "memory-panel";
      panel.innerHTML = `<summary>Скин аватара</summary><div class="memory-body" id="skinButtons"></div>`;
      const chatCol = document.querySelector(".chat-col");
      if (chatCol) chatCol.insertBefore(panel, chatCol.querySelector(".memory-panel"));
    }
    const container = document.getElementById("skinButtons");
    if (!container) return;
    container.innerHTML = "";
    Object.entries(SKINS).forEach(([id, skin]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "skin-btn";
      btn.dataset.skin = id;
      btn.textContent = skin.name;
      btn.style.background = skin.gold;
      btn.style.color = skin.bg;
      btn.onclick = () => applySkin(id);
      container.appendChild(btn);
    });
    const saved = localStorage.getItem("katarina-skin") || "classic";
    applySkin(saved);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", renderSkinPicker);
  } else {
    renderSkinPicker();
  }

  window.applyKatarinaSkin = applySkin;
})();
