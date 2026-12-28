# Katarina AI Agent Avatar

Живой развивающийся аватар-ИИ агент Катарины для чат-бота и Мастерской Катарины.

## Запуск

1. Открой `index.html` в браузере (или через GitHub Pages).
2. Разреши доступ к синтезу речи, если хочешь слышать голос.
3. Для локальной модели нажми «Загрузить модель» (нужен WebGPU).

## Новые возможности (2026-12-28)

- **Agent Core** (`katarina-agent-core.js`) — модульный агент с Skill Registry.
- **Саморазвитие**: навыки и правила сохраняются в localStorage, можно предлагать улучшения из обратной связи.
- **Скины** (`katarina-skins.js`) — темы интерфейса и аватара.
- **Плагины** — пример в `katarina-plugin-example.js`.
- Локальная модель (Qwen2.5), GitHub-инспектор, опыт-заметки, вложения, речь, эмоции.

## Подключение модулей

В конце `index.html` перед `</body>` добавь:

```html
<script src="katarina-agent-core.js"></script>
<script src="katarina-skins.js"></script>
<script src="katarina-plugin-example.js"></script>
```

После этого доступны `window.KatarinaAgent` и `window.KatarinaSkills`.

## Самообучение

```js
const proposal = KatarinaAgent.learn("Нужно лучше анализировать ошибки в коде");
console.log(proposal);
KatarinaSkills.approve(proposal.id);
```

Модель не дообучается весами — развивается через навыки, память и правила. Это честный и безопасный подход.

Сделано для Мастерской Катарины.
