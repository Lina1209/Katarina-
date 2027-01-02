# Katarina AI Agent Avatar

Живой развивающийся аватар-ИИ агент Катарины для чат-бота и Мастерской Катарины.

## Запуск

1. Открой `index.html` в браузере (или через GitHub Pages).
2. Разреши доступ к синтезу речи, если хочешь слышать голос.
3. Для локальной модели нажми «Загрузить модель» (нужен WebGPU).

## Новое в 2027-01

- **Бесплатные облачные модели** (`katarina-free-cloud.js`) — Groq, Gemini, OpenRouter. Ключи только в твоём браузере.
- **Поиск** — Serper (2500 бесплатно) или Tavily.
- **Evolution Pack** — расширенные скины, творческие плагины, рассуждения.
- **Память и навыки** — UI для фактов, маршрутизация, локальное сохранение.
- Живой аватар с эмоциями и жестами.

## Бесплатные модели и поиск

1. Получи ключи:
   - Groq: [console.groq.com](https://console.groq.com)
   - Gemini: [aistudio.google.com](https://aistudio.google.com)
   - OpenRouter: [openrouter.ai](https://openrouter.ai)
   - Serper: [serper.dev](https://serper.dev) (2500 бесплатно)
2. В конце `index.html` перед `</body>` добавь:
   ```html
   <script src="katarina-free-cloud.js"></script>
   ```
3. Обнови страницу — появится панель «Бесплатные модели и поиск».
4. Вставь ключи и нажми «Сохранить».

Ключи хранятся только в localStorage твоего браузера.

## Подключение модулей

В конце `index.html` перед `</body>` можно добавить:

```html
<script src="katarina-agent-core.js"></script>
<script src="katarina-evolution-pack.js"></script>
<script src="katarina-reasoning-search.js"></script>
<script src="katarina-free-cloud.js"></script>
```

## Возможности

- Живой аватар с видео и эмоциями
- Речь (синтез и распознавание)
- Локальная модель (WebLLM / Qwen)
- Облачные модели (Groq / Gemini / OpenRouter)
- Поиск в интернете (Serper / Tavily)
- Память, навыки, скины, плагины
- PWA и Electron

Сделано для Мастерской Катарины.
