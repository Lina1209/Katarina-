# Защищённый GitHub API для Катарины

Cloudflare Worker выполняет операции GitHub только после проверки Cloudflare Access JWT владельца. GitHub App token остаётся на сервере.

## Безопасность

- Проверяется подпись RS256 по Cloudflare Access JWKS, issuer, audience, exp, nbf и точный OWNER_EMAIL.
- Запросы принимаются только с APP_ORIGIN.
- Репозитории ограничены ALLOWED_REPOSITORIES.
- Чтение и запись требуют owner Access JWT.
- Скрытые служебные каталоги и потенциальные секреты исключены из чтения и записи.
- Изменения разрешены только в ветках с префиксом `katarina/`.
- Перед записью сверяются SHA базовой ветки и каждого файла.
- Запись ограничена 5 файлами до 45 KB; создаётся commit только в новую ветку.
- PR не открывается, слияние и deployment не выполняются.

## Переменные Worker

Обычные variables:
- `APP_ORIGIN=https://lina1209.github.io`
- `ALLOWED_REPOSITORIES=Lina1209/Katarina-`
- `ALLOWED_BRANCH_PREFIX=katarina/` (Worker rejects any other prefix)
- `ACCESS_TEAM_DOMAIN` — имя команды Cloudflare Access без домена.
- `ACCESS_AUD` — Audience Tag приложения Access.
- `OWNER_EMAIL` — точный email владельца.

Secrets:
- `GITHUB_APP_ID`
- `GITHUB_INSTALLATION_ID`
- `GITHUB_APP_PRIVATE_KEY`

GitHub App достаточно права Contents: Read and write. Не выдавайте Administration, Actions и другие ненужные разрешения.

## API (все запросы POST)

### Получить ветки репозитория

`POST /github/branches`

```json
{"repository":"Lina1209/Katarina-","ref":"main"}
```

Возвращает до 100 веток и SHA последнего коммита каждой ветки.

### Получить дерево репозитория

`POST /github/tree`

```json
{"repository":"Lina1209/Katarina-","ref":"main"}
```

Возвращает до 5000 безопасных путей, размеры и blob SHA. Секретные и служебные каталоги исключаются. Поле `truncated` сообщает об ограничении GitHub или локальном лимите.

### Прочитать UTF-8 файл

`POST /github/file`

```json
{"repository":"Lina1209/Katarina-","ref":"main","path":"README.md"}
```

Максимальный размер одного файла — 200 KB. Бинарные и не-UTF-8 файлы не возвращаются.

### Записать подтверждённые изменения в новую ветку

`POST /github/commit`

```json
{
  "repository":"Lina1209/Katarina-",
  "baseBranch":"main",
  "baseSha":"<40-char commit SHA>",
  "branch":"katarina/review-20261226",
  "message":"Apply approved Katarina changes",
  "files":[{
    "path":"src/example.js",
    "expectedSha":"<current blob SHA>",
    "approved":true,
    "content":"complete UTF-8 file contents"
  }]
}
```

Только существующие UTF-8 файлы. Требуется отдельное подтверждение каждого файла. Запись в main, merge, PR и deployment не выполняются.

## Проверки

Из каталога Worker: `npm test` запускает локальные тесты маршрутизации без доступа к GitHub и без секретов. `npm run check` проверяет синтаксис Worker.

## Развёртывание

Код в feature-ветке не является опубликованной версией. После локальных и интеграционных проверок его можно развернуть отдельным действием. Не вставляйте токены или private key в браузер, localStorage или репозиторий.
