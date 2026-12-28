/**
 * Небольшие UI-улучшения
 */
(() => {
  document.addEventListener("DOMContentLoaded", () => {
    const panel = document.getElementById("localModelPanel");
    if (!panel || document.getElementById("modelSelector")) return;

    const div = document.createElement("div");
    div.style.marginTop = "8px";
    div.innerHTML = `
      <label style="font-size:13px;color:#b6a995">Предпочитаемая модель:</label><br>
      <select id="modelSelector" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;background:#221c18;color:#efe6d6;border:1px solid #66533b">
        <option value="Qwen2.5-0.5B-Instruct-q4f16_1-MLC">Qwen 0.5B (быстрая)</option>
        <option value="Qwen2.5-1.5B-Instruct-q4f16_1-MLC">Qwen 1.5B (умнее)</option>
      </select>
      <label style="display:flex;gap:8px;align-items:center;margin-top:8px;font-size:13px;color:#b6a995">
        <input id="autoMemoryToggle" type="checkbox" style="width:auto"> Авто-запоминание важных фраз
      </label>
    `;
    panel.querySelector(".memory-body")?.appendChild(div);

    const sel = document.getElementById("modelSelector");
    if (sel && window.KatarinaModelSelector) {
      sel.value = window.KatarinaModelSelector.getPreferred();
      sel.addEventListener("change", () => window.KatarinaModelSelector.setModel(sel.value));
    }
    const auto = document.getElementById("autoMemoryToggle");
    if (auto && window.KatarinaAutoMemory) {
      auto.checked = window.KatarinaAutoMemory.enabled;
      auto.addEventListener("change", () => auto.checked ? window.KatarinaAutoMemory.enable() : window.KatarinaAutoMemory.disable());
    }
  });
})();
