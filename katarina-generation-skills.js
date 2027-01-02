/**
 * Katarina Generation Skills
 * User-authorized image generation and short frame-based WebM animation.
 */
(() => {
  "use strict";

  const MODEL = "@cf/black-forest-labs/flux-1-schnell";
  const API_BASE = "https://api.cloudflare.com/client/v4/accounts/";
  const ANIMATION_FRAMES = [
    "starting pose, establishing the scene",
    "the subject begins a small natural movement",
    "the movement continues, keep the same subject and composition",
    "the subject settles into a final pose, keep the same scene"
  ];
  let credentials = { accountId: "", apiToken: "" };
  let billingAcknowledged = false;
  const mediaUrls = new Set();

  function createMediaUrl(blob) {
    const url = URL.createObjectURL(blob);
    mediaUrls.add(url);
    return url;
  }

  function cleanPrompt(text) {
    return String(text || "")
      .replace(/^(?:промпт|промт|prompt)\s+(?:для\s+)?(?:видео|video)\s*[:—-]\s*/i, "")
      .replace(/^(?:промпт|промт|prompt)\s*[:—-]\s*/i, "")
      .replace(/^(?:нарисуй|изобрази|сгенерируй|создай|сделай|покажи|визуализируй|оживи|анимируй|draw|generate|create|make|render)\s*(?:мне\s*)?(?:(?:коротк(?:ую|ий|ая|ое)?\s+)?(?:изображение|картинку|фото|иллюстрацию|портрет|видео|анимацию|ролик|image|picture|photo|video|animation)\s*)?/i, "")
      .replace(/^[:—-]\s*/, "")
      .replace(/^(?:изображение|картинка|фото|видео|анимация|image|video)\s*[:—-]\s*/i, "")
      .replace(/^(?:по\s+)?(?:этому\s+)?(?:текстовому\s+)?(?:промпту|промту|prompt)\s*[:—-]?\s*/i, "")
      .trim();
  }

  function classifyRequest(text) {
    const value = String(text || "").trim();
    const lower = value.toLocaleLowerCase("ru-RU");
    if (!value || /^(?:составь|напиши|придумай|улучши|сформулируй|переведи)\s+.{0,50}(?:промпт|промт|prompt)/i.test(lower)) return null;
    if (/^(?:промпт|промт|prompt)\s+(?:для\s+)?(?:видео|video)\s*[:—-]/i.test(value)) return "video";
    if (/^(?:промпт|промт|prompt)\s*[:—-]/i.test(value)) return "image";
    if (/(?:промпт|промт|prompt)\s+для/i.test(lower) && !/(?:сгенерируй|создай|нарисуй|сделай|generate|create|draw)/i.test(lower)) return null;
    const action = /(?:^|\s)(?:нарисуй|изобрази|сгенерируй|создай|сделай|покажи|визуализируй|оживи|анимируй|преврати|generate|create|draw|render|animate)(?=$|\s|[:—,-])/i.test(lower);
    if (action && /(?:видео|ролик|анимаци\w*|video|animation|clip)/i.test(lower)) return "video";
    if (action && (/(?:изображени\w*|картинк\w*|фото|иллюстраци\w*|портрет|обложк\w*|image|picture|photo|illustration)/i.test(lower) ||
        /^(?:нарисуй|изобрази|draw)(?:\s|$)/i.test(lower))) return "image";
    if (/(?:сгенерируй|создай|сделай|generate|create)\s*.{0,50}(?:по|на основе|using|from)\s+(?:этому\s+)?(?:промпту|промту|prompt)/i.test(lower)) return "image";
    if (/^(?:image|picture|photo|изображение|картинка)\s*[:—-]/i.test(value)) return "image";
    if (/^(?:video|видео|анимация)\s*[:—-]/i.test(value)) return "video";
    return null;
  }

  function generationSettings() {
    return billingAcknowledged ? credentials : { accountId: "", apiToken: "" };
  }

  function configure(accountId, apiToken, acknowledgeBilling) {
    const consent = acknowledgeBilling === true;
    const valid = /^[a-f\d]{32}$/i.test(String(accountId || "").trim()) && !!String(apiToken || "").trim();
    credentials = valid && consent
      ? { accountId: String(accountId).trim(), apiToken: String(apiToken).trim() }
      : { accountId: "", apiToken: "" };
    billingAcknowledged = valid && consent;
    return billingAcknowledged;
  }

  function renderSettings() {
    if (document.getElementById("katarinaGenerationSettings")) return;
    const host = document.querySelector(".chat-col");
    if (!host) return;

    const panel = document.createElement("details");
    panel.id = "katarinaGenerationSettings";
    panel.className = "memory-panel";
    panel.innerHTML = `
      <summary>Генерация изображений и коротких WebM-анимаций</summary>
      <div class="memory-body">
        <p class="memory-muted">Cloudflare Workers AI: бесплатная общая квота — до 10 000 Neurons в сутки. Нужны твои Account ID и API-токен с правами Workers AI Read и Edit. После сохранения поля очищаются; токен хранится только в памяти этой вкладки. На бесплатном тарифе запросы сверх квоты останавливаются; на платном аккаунте сверхквотное использование может тарифицироваться. Анимация выполняет четыре генерации.</p>
        <label class="memory-muted" for="katarinaCloudflareAccount">Cloudflare Account ID</label>
        <input id="katarinaCloudflareAccount" autocomplete="off" spellcheck="false">
        <label class="memory-muted" for="katarinaCloudflareToken">Личный API-токен (не вставляй общий/секретный ключ проекта)</label>
        <input id="katarinaCloudflareToken" type="password" autocomplete="off" spellcheck="false">
        <label class="memory-muted"><input id="katarinaCloudflareBillingConsent" type="checkbox" style="width:auto;min-width:0"> Я проверила тариф и понимаю, что на платном аккаунте использование сверх бесплатной квоты может списываться с баланса.</label>
        <div class="memory-actions">
          <button id="katarinaCloudflareSave" type="button">Использовать в этой вкладке</button>
          <button id="katarinaCloudflareClear" type="button">Очистить</button>
        </div>
        <div id="katarinaGenerationStatus" class="memory-muted" role="status" aria-live="polite"></div>
      </div>
    `;
    host.appendChild(panel);

    panel.querySelector("#katarinaCloudflareSave").addEventListener("click", () => {
      const accountId = panel.querySelector("#katarinaCloudflareAccount").value.trim();
      const apiToken = panel.querySelector("#katarinaCloudflareToken").value.trim();
      const consent = panel.querySelector("#katarinaCloudflareBillingConsent").checked;
      credentials = { accountId: "", apiToken: "" };
      billingAcknowledged = false;
      if (!/^[a-f\d]{32}$/i.test(accountId) || !apiToken) {
        panel.querySelector("#katarinaGenerationStatus").textContent = "Проверь Account ID (32 шестнадцатеричных символа) и личный токен.";
        return;
      }
      if (!consent) {
        panel.querySelector("#katarinaGenerationStatus").textContent = "Подтверди, что ознакомилась с квотой и возможной тарификацией.";
        return;
      }
      configure(accountId, apiToken, true);
      panel.querySelector("#katarinaCloudflareAccount").value = "";
      panel.querySelector("#katarinaCloudflareToken").value = "";
      panel.querySelector("#katarinaGenerationStatus").textContent = "Данные доступны только до закрытия или перезагрузки этой вкладки.";
    });
    panel.querySelector("#katarinaCloudflareBillingConsent").addEventListener("change", event => {
      if (!event.target.checked) {
        configure("", "", false);
        panel.querySelector("#katarinaGenerationStatus").textContent = "Согласие снято; сохранённый в памяти токен удалён.";
      }
    });
    panel.querySelector("#katarinaCloudflareClear").addEventListener("click", () => {
      credentials = { accountId: "", apiToken: "" };
      billingAcknowledged = false;
      panel.querySelector("#katarinaCloudflareAccount").value = "";
      panel.querySelector("#katarinaCloudflareToken").value = "";
      panel.querySelector("#katarinaCloudflareBillingConsent").checked = false;
      panel.querySelector("#katarinaGenerationStatus").textContent = "Данные очищены.";
    });
  }

  function statusNode(text) {
    const box = document.getElementById("messages");
    if (!box) return null;
    const node = document.createElement("div");
    node.className = "msg katarina";
    node.setAttribute("role", "status");
    node.textContent = text;
    box.appendChild(node);
    box.scrollTop = box.scrollHeight;
    return node;
  }

  async function requestImage(prompt) {
    const { accountId, apiToken } = generationSettings();
    if (!accountId || !apiToken || !billingAcknowledged) {
      throw new Error("Открой настройки генерации, введи Account ID и личный API-токен и подтверди условия тарифа.");
    }
    if (!prompt.trim()) throw new Error("Добавь описание изображения или промпт.");
    if (prompt.length > 1800) throw new Error("Промпт слишком длинный. Максимальная длина — 1800 символов.");

    const response = await fetch(`${API_BASE}${encodeURIComponent(accountId)}/ai/run/${MODEL}`, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiToken,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ prompt, steps: 4 })
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) throw new Error("Cloudflare отклонил токен или у него нет доступа Workers AI.");
      if (response.status === 429) throw new Error("Достигнут лимит запросов. Попробуй позже.");
      if (response.status === 402) throw new Error("Бесплатная суточная квота исчерпана или для аккаунта требуется платёжная настройка.");
      throw new Error(`Cloudflare Workers AI вернул HTTP ${response.status}.`);
    }

    const result = await response.json();
    if (result.success === false || typeof result.result?.image !== "string") {
      throw new Error("Cloudflare не вернул изображение. Проверь доступность модели и квоту аккаунта.");
    }
    const binary = atob(result.result.image);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: "image/png" });
  }

  function appendDownload(container, url, filename, label) {
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.textContent = label;
    link.style.cssText = "display:inline-block;margin-top:8px;padding:7px 12px;background:#3a2e24;color:#efe6d6;border-radius:8px;text-decoration:none";
    container.appendChild(link);
  }

  function showImage(blob, prompt) {
    const box = document.getElementById("messages");
    if (!box) return;
    const url = createMediaUrl(blob);
    const wrap = document.createElement("div");
    wrap.className = "msg katarina";
    const img = document.createElement("img");
    img.src = url;
    img.alt = prompt;
    img.loading = "lazy";
    img.style.cssText = "max-width:100%;border-radius:12px;display:block";
    const caption = document.createElement("div");
    caption.className = "memory-muted";
    caption.textContent = "Изображение создано Cloudflare Workers AI.";
    wrap.append(img, caption);
    appendDownload(wrap, url, "katarina-image.png", "Скачать изображение");
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async function makeWebM(frameBlobs) {
    if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement === "undefined" ||
        typeof createImageBitmap !== "function") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context || typeof canvas.captureStream !== "function") return null;

    const images = await Promise.all(frameBlobs.map(blob => createImageBitmap(blob)));
    const stream = canvas.captureStream(6);
    const supportedTypes = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
    const mimeType = typeof MediaRecorder.isTypeSupported === "function"
      ? supportedTypes.find(type => MediaRecorder.isTypeSupported(type))
      : "";
    if (typeof MediaRecorder.isTypeSupported === "function" && !mimeType) {
      stream.getTracks().forEach(track => track.stop());
      images.forEach(image => image.close());
      return null;
    }
    let recorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
      stream.getTracks().forEach(track => track.stop());
      images.forEach(image => image.close());
      return null;
    }
    if (recorder.mimeType && !recorder.mimeType.toLowerCase().startsWith("video/webm")) {
      stream.getTracks().forEach(track => track.stop());
      images.forEach(image => image.close());
      return null;
    }
    const chunks = [];
    const done = new Promise((resolve, reject) => {
      recorder.addEventListener("dataavailable", event => {
        if (event.data.size) chunks.push(event.data);
      });
      recorder.addEventListener("error", () => reject(new Error("Браузер не смог записать WebM.")), { once: true });
      recorder.addEventListener("stop", () => resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" })), { once: true });
    });
    try {
      recorder.start();
      for (const image of images) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        await sleep(700);
      }
      recorder.stop();
      return await done;
    } finally {
      stream.getTracks().forEach(track => track.stop());
      images.forEach(image => image.close());
      if (recorder.state !== "inactive") recorder.stop();
    }
  }

  function showVideo(blob, prompt) {
    const box = document.getElementById("messages");
    if (!box) return;
    const url = createMediaUrl(blob);
    const wrap = document.createElement("div");
    wrap.className = "msg katarina";
    const video = document.createElement("video");
    video.src = url;
    video.controls = true;
    video.loop = true;
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = "max-width:100%;border-radius:12px;display:block";
    const caption = document.createElement("div");
    caption.className = "memory-muted";
    caption.textContent = "Короткая анимация WebM из 4 изображений AI; это не результат видеомодели. Промпт: " + prompt;
    wrap.append(video, caption);
    appendDownload(wrap, url, "katarina-animation.webm", "Скачать WebM");
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
  }

  function showFrames(frameBlobs, prompt) {
    const box = document.getElementById("messages");
    if (!box) return;
    const wrap = document.createElement("div");
    wrap.className = "msg katarina";
    wrap.textContent = "Браузер не поддерживает запись WebM. Сгенерированы отдельные кадры:";
    for (const blob of frameBlobs) {
      const image = document.createElement("img");
      image.src = createMediaUrl(blob);
      image.alt = prompt;
      image.style.cssText = "max-width:100%;border-radius:12px;display:block;margin-top:8px";
      wrap.appendChild(image);
    }
    box.appendChild(wrap);
    box.scrollTop = box.scrollHeight;
  }

  function updateStatus(node, message) {
    if (node) node.textContent = message;
    const panelStatus = document.getElementById("katarinaGenerationStatus");
    if (panelStatus) panelStatus.textContent = message;
  }

  async function skillRouter(text) {
    const type = classifyRequest(text);
    if (!type) return null;
    const prompt = cleanPrompt(text);
    const progress = statusNode(type === "video" ? "Генерирую 4 кадра и собираю короткую WebM-анимацию. Это может занять несколько минут…" : "Передаю промпт в Cloudflare Workers AI…");

    try {
      if (type === "image") {
        const image = await requestImage(prompt);
        showImage(image, prompt);
        updateStatus(progress, "Изображение готово. Ссылка для скачивания добавлена.");
        return "Изображение создано по твоему описанию и показано выше.";
      }

      if (!window.confirm("Для короткой анимации будут сделаны 4 отдельных изображения. Они используют дневную бесплатную квоту твоего Cloudflare-аккаунта. Продолжить?")) {
        updateStatus(progress, "Генерация анимации отменена; запросы к провайдеру не отправлялись.");
        return "Хорошо, генерацию анимации отменила; запросы к провайдеру не отправлялись.";
      }
      if (prompt.length > 1600) throw new Error("Промпт слишком длинный для анимации. Сократи его до 1600 символов.");
      const frames = [];
      for (const [index, motion] of ANIMATION_FRAMES.entries()) {
        updateStatus(progress, `Создаю кадр ${index + 1} из ${ANIMATION_FRAMES.length}…`);
        frames.push(await requestImage(`${prompt}. Consistent scene and subject. ${motion}.`));
      }
      const video = await makeWebM(frames);
      if (video) {
        showVideo(video, prompt);
        updateStatus(progress, "WebM-анимация готова. Это последовательность AI-кадров, не видеомодель.");
        return "Короткая WebM-анимация из 4 AI-кадров готова; это не генерация видеомоделью.";
      }
      showFrames(frames, prompt);
      updateStatus(progress, "Кадры готовы, но браузер не поддерживает экспорт WebM.");
      return "Кадры созданы. Этот браузер не поддерживает сборку WebM-анимации.";
    } catch (error) {
      const message = error instanceof Error ? error.message : "Неизвестная ошибка генерации.";
      updateStatus(progress, "Не удалось выполнить генерацию: " + message);
      return "Не удалось сгенерировать результат. " + message;
    }
  }

  function init() {
    renderSettings();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
  if (typeof window.addEventListener === "function") {
    window.addEventListener("pagehide", () => {
      for (const url of mediaUrls) URL.revokeObjectURL(url);
      mediaUrls.clear();
    }, { once: true });
  }

  window.KatarinaGeneration = { skillRouter, classifyRequest, extractPrompt: cleanPrompt, configure, generateImage: requestImage };
  console.info("Katarina Generation Skills loaded");
})();
