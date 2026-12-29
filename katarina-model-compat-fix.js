/**
 * Исправление совместимости локальной модели с устройствами,
 * у которых maxComputeWorkgroupStorageSize = 16384 (вместо 32768).
 */
(() => {
  const statusEl = () => document.getElementById("localModelStatus");

  async function getAdapterLimits() {
    if (!navigator.gpu) return null;
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) return null;
      return adapter.limits;
    } catch (e) {
      console.warn("Adapter limits check failed", e);
      return null;
    }
  }

  function patchLoad() {
    if (window._modelCompatPatched) return;
    const orig = window.loadLocalModel;
    if (typeof orig !== "function") return;
    window._modelCompatPatched = true;

    window.loadLocalModel = async function() {
      const limits = await getAdapterLimits();
      const maxWorkgroup = limits?.maxComputeWorkgroupStorageSize || 0;

      if (statusEl()) {
        statusEl().textContent = `ВебGPU лимит workgroup storage: ${maxWorkgroup || "неизвестно"} байт.`;
      }

      if (maxWorkgroup > 0 && maxWorkgroup < 32768) {
        if (statusEl()) {
          statusEl().textContent =
            `Устройство поддерживает только ${maxWorkgroup} байт workgroup storage (нужно 32768). ` +
            `Модель Qwen 0.5B может не загрузиться. Попробуй Chrome/Edge или устройство с лучшей поддержкой WebGPU. ` +
            `Обычный чат продолжает работать.`;
        }
        console.warn("Low maxComputeWorkgroupStorageSize:", maxWorkgroup);
      }

      try {
        return await orig.apply(this, arguments);
      } catch (err) {
        const msg = String(err?.message || err);
        if (msg.includes("maxComputeWorkgroupStorageSize") || msg.includes("32768")) {
          if (statusEl()) {
            statusEl().textContent =
              "Не удалось загрузить модель: устройство не поддерживает требуемый размер workgroup storage (32768). " +
              "Это ограничение WebGPU на этом браузере/GPU. Попробуй Chrome, обнови драйверы или используй обычный чат. " +
              "Ошибка: " + msg.slice(0, 180);
          }
        }
        throw err;
      }
    };

    console.log("Model compatibility fix applied");
  }

  if (typeof window.loadLocalModel === "function") {
    patchLoad();
  } else {
    setTimeout(patchLoad, 1200);
  }

  const origCheck = window.checkLocalModelSupport;
  if (typeof origCheck === "function") {
    window.checkLocalModelSupport = async function() {
      const ok = await origCheck.apply(this, arguments);
      if (!ok) return false;
      const limits = await getAdapterLimits();
      const maxW = limits?.maxComputeWorkgroupStorageSize || 0;
      if (statusEl() && maxW) {
        const warn = maxW < 32768 ? " (ниже требуемых 32768 — модель может не загрузиться)" : "";
        statusEl().textContent = `ВебGPU доступен. Workgroup storage: ${maxW}${warn}.`;
      }
      return true;
    };
  }
})();
