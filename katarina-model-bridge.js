/**
 * Bridge: exposes the local WebLLM (Qwen) engine to the Agent Core
 * and improves connection reliability.
 */
(() => {
  // Ensure the engine is available on window once loaded
  const originalLoad = window.loadLocalModel;
  if (typeof originalLoad === "function") {
    window.loadLocalModel = async function() {
      const result = await originalLoad.apply(this, arguments);
      if (window.localModelEngine) {
        console.log("Model bridge: localModelEngine exposed for Agent Core");
      }
      return result;
    };
  }

  // Poll / patch in case the variable is set later
  const observer = new MutationObserver(() => {
    if (typeof localModelEngine !== "undefined" && localModelEngine && !window.localModelEngine) {
      window.localModelEngine = localModelEngine;
      console.log("Model bridge: attached existing engine");
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  // Also expose a helper
  window.ensureModelBridge = () => {
    if (typeof localModelEngine !== "undefined" && localModelEngine) {
      window.localModelEngine = localModelEngine;
      return true;
    }
    return false;
  };

  console.log("Katarina model bridge loaded");
})();
