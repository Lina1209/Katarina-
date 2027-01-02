/**
 * Katarina Generation Skills
 * Генерация изображений (Pollinations, без ключа) и простых анимаций
 */
(() => {
  "use strict";

  function extractPrompt(text) {
    return String(text || "")
      .replace(/^(?:нарисуй|сгенерируй|создай|сделай|покажи)\s*(?:мне\s*)?(?:изображение|картинку|фото|видео|анимацию|ролик)?\s*(?:по\s*(?:описанию|запросу)?)?\s*/i, "")
      .replace(/^(?:image|picture|photo|video|generate|draw)\s*/i, "")
      .trim() || "a quiet red-haired girl with a gold brush, warm light, literary mood";
  }

  function isImageRequest(text) {
    return /нарисуй|сгенерируй\s*(?:изображение|картинку|фото)|создай\s*(?:изображение|картинку|фото)|нарисуй\s*(?:мне)?|картинк[ауе]|изображени[ея]|фото\s*(?:по|с)|generate\s*image|draw\s+/i.test(text || "");
  }

  function isVideoRequest(text) {
    return /сгенерируй\s*видео|создай\s*видео|сделай\s*видео|анимаци[яю]|ролик|video\s*(?:of|generate)/i.test(text || "");
  }

  function generateImage(prompt) {
    const seed = Math.floor(Math.random() * 100000);
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=768&height=768&seed=${seed}&nologo=true`;
    return {
      type: "image",
      url,
      prompt,
      html: `<div class="katarina-gen" style="margin:8px 0">
        <img src="${url}" alt="${prompt.replace(/"/g, """)}" style="max-width:100%;border-radius:12px;display:block" loading="lazy">
        <div style="font-size:12px;color:#a39886;margin-top:6px">Сгенерировано бесплатно · Pollinations</div>
      </div>`
    };
  }

  function generateSimpleAnimation(prompt) {
    const seed = Math.floor(Math.random() * 100000);
    const frames = [0, 1, 2, 3].map(i =>
      `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + ", frame " + (i + 1))}?width=512&height=512&seed=${seed + i}&nologo=true`
    );
    const html = `<div class="katarina-anim" style="margin:8px 0;position:relative;max-width:512px">
      ${frames.map((src, i) => `<img src="${src}" style="width:100%;border-radius:12px;${i ? "display:none" : ""}" data-frame="${i}" loading="lazy">`).join("")}
      <div style="font-size:12px;color:#a39886;margin-top:6px">Простая анимация из 4 кадров · бесплатно</div>
    </div>
    <script>
      (function(){
        const box = document.currentScript.previousElementSibling;
        if (!box) return;
        const imgs = box.querySelectorAll("img");
        let i = 0;
        setInterval(() => {
          imgs.forEach((img, idx) => img.style.display = idx === i ? "" : "none");
          i = (i + 1) % imgs.length;
        }, 800);
      })();
    </script>`;
    return { type: "animation", frames, prompt, html };
  }

  async function skillRouter(text) {
    if (isVideoRequest(text)) {
      const prompt = extractPrompt(text);
      const gen = generateSimpleAnimation(prompt);
      return gen.html;
    }
    if (isImageRequest(text)) {
      const prompt = extractPrompt(text);
      const gen = generateImage(prompt);
      return gen.html;
    }
    return null;
  }

  window.KatarinaGeneration = { skillRouter, generateImage, generateSimpleAnimation };
  console.info("Katarina Generation Skills loaded");
})();
