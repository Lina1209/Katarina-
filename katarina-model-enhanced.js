/**
 * Улучшения локальной модели
 * Более надёжный мост и статус.
 */
(() => {
  window.KatarinaModel = {
    isReady() {
      return !!(window.localModelEngine && document.getElementById("useLocalModel")?.checked);
    },
    getStatus() {
      return this.isReady() ? "Модель активна и используется" : "Модель не активна";
    }
  };
  console.log("Model enhancements loaded");
})();
