/**
 * Совместимая загрузка локальной модели Катарины.
 * WebLLM требует 32 KiB workgroup storage. На адаптерах с меньшим лимитом
 * используем Transformers.js/WASM на CPU вместо заведомо падающего WebGPU.
 * Никакая модель не загружается автоматически: только по нажатию пользователя.
 */
(() => {
  const $ = (id) => document.getElementById(id);
  const status = () => $('localModelStatus');
  const loadButton = () => $('loadLocalModel');
  const checkButton = () => $('checkLocalModel');
  const useToggle = () => $('useLocalModel');
  const CPU_MODEL_ID = 'onnx-community/Qwen2.5-0.5B-Instruct';

  let adapterInfoPromise;
  let cpuPipelinePromise = null;
  let cpuGenerator = null;

  async function getGpuInfo() {
    if (!navigator.gpu) return { available: false, limit: 0 };
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) return { available: false, limit: 0 };
      return {
        available: true,
        limit: Number(adapter.limits?.maxComputeWorkgroupStorageSize || 0)
      };
    } catch (error) {
      console.warn('Katarina: WebGPU adapter check failed', error);
      return { available: false, limit: 0 };
    }
  }

  async function checkCompatibility() {
    const el = status();
    if (!el) return false;
    const info = await getGpuInfo();
    if (info.available && info.limit >= 32768) {
      el.textContent = `WebGPU совместим: workgroup storage ${info.limit} байт. Модель загрузится после нажатия.`;
    } else if (info.available) {
      el.textContent = `У WebGPU лимит ${info.limit} байт, а движку WebLLM нужно 32768. Будет использован локальный CPU/WASM-режим; он медленнее, но не требует этого лимита.`;
    } else {
      el.textContent = 'WebGPU недоступен. Можно попробовать локальный CPU/WASM-режим; он медленнее и требует свободной оперативной памяти.';
    }
    return true;
  }

  async function loadCompatibleModel() {
    if (typeof localModelEngine !== 'undefined' && localModelEngine) {
      status().textContent = 'Локальная модель уже загружена.';
      useToggle().disabled = false;
      return;
    }

    const load = loadButton();
    const check = checkButton();
    load.disabled = true;
    check.disabled = true;
    useToggle().checked = false;
    status().textContent = 'Проверяю возможности устройства…';

    try {
      const info = await getGpuInfo();

      if (info.available && info.limit >= 32768) {
        status().textContent = 'Устройство поддерживает WebGPU. Загружаю модель…';
        localModelModulePromise ||= import('https://esm.run/@mlc-ai/web-llm@0.2.89');
        const webllm = await localModelModulePromise;
        localModelEngine = await webllm.CreateMLCEngine(LOCAL_MODEL_ID, {
          initProgressCallback: (p) => {
            status().textContent = p?.text || 'Инициализация WebGPU-модели…';
          }
        });
        localModelEngine.__katarinaBackend = 'webgpu';
      } else {
        status().textContent = 'Ограничение WebGPU обнаружено. Подключаю CPU/WASM-движок и загружаю небольшую модель. Первый запуск скачает файлы модели; скорость зависит от процессора и памяти устройства…';
        const transformers = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2');
        cpuPipelinePromise ||= transformers.pipeline('text-generation', CPU_MODEL_ID, {
          device: 'wasm',
          dtype: 'q4',
          progress_callback: (p) => {
            if (p?.status === 'progress' && p?.file) {
              const pct = Number.isFinite(p.progress) ? ` ${Math.round(p.progress)}%` : '';
              status().textContent = `Загрузка локальной модели: ${p.file}${pct}`;
            } else if (p?.status) {
              status().textContent = `Подготовка CPU/WASM-модели: ${p.status}`;
            }
          }
        });
        cpuGenerator = await cpuPipelinePromise;

        // Совместимый с существующим getLocalModelReply интерфейс.
        localModelEngine = {
          __katarinaBackend: 'wasm',
          chat: { completions: { create: async ({ messages, max_tokens = 320 }) => {
            const generated = await cpuGenerator(messages, {
              max_new_tokens: max_tokens,
              do_sample: true,
              temperature: 0.65,
              return_full_text: false
            });
            const item = Array.isArray(generated) ? generated[0] : generated;
            let answer = item?.generated_text;
            if (Array.isArray(answer)) answer = answer.filter(x => x?.role === 'assistant').map(x => x.content).join('\n');
            if (typeof answer !== 'string') answer = '';
            return { choices: [{ message: { content: answer.trim() } }] };
          }}},
          async unload() {
            // WASM allocations are released by dropping the pipeline references.
            cpuGenerator = null;
            cpuPipelinePromise = null;
          }
        };
      }

      useToggle().disabled = false;
      useToggle().checked = true;
      const backend = localModelEngine.__katarinaBackend === 'wasm' ? 'CPU/WASM' : 'WebGPU';
      status().textContent = `Модель загружена (${backend}). Она работает локально на устройстве; интернет нужен только для первой загрузки файлов модели.`;
    } catch (error) {
      console.error('Katarina compatible local model load failed:', error);
      localModelEngine = null;
      cpuGenerator = null;
      cpuPipelinePromise = null;
      useToggle().checked = false;
      useToggle().disabled = true;
      const message = String(error?.message || error);
      if (/maxComputeWorkgroupStorageSize/i.test(message)) {
        status().textContent = 'WebGPU на этом устройстве не поддерживает нужный лимит, а CPU/WASM-резервный движок тоже не смог запуститься. Обычный бесплатный чат продолжает работать. Подробности: ' + message.slice(0, 220);
      } else {
        status().textContent = 'Не удалось загрузить локальную модель. Обычный бесплатный чат продолжает работать. Подробности: ' + message.slice(0, 220);
      }
    } finally {
      load.disabled = false;
      check.disabled = false;
    }
  }

  // Capture-phase handler prevents the original WebLLM-only click handler
  // from running on incompatible GPUs.
  document.addEventListener('click', (event) => {
    const target = event.target?.closest?.('#loadLocalModel');
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    loadCompatibleModel();
  }, true);

  document.addEventListener('click', (event) => {
    const target = event.target?.closest?.('#checkLocalModel');
    if (!target) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    checkCompatibility();
  }, true);

  // Replace the global function for callers outside the button handler too.
  window.loadLocalModel = loadCompatibleModel;
  window.checkLocalModelSupport = checkCompatibility;
  console.info('Katarina compatible local-model loader installed');
})();
