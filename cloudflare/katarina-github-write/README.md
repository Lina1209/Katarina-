# Защищённая запись GitHub для Катарины

Отдельный Cloudflare Worker для записи **только в новую ветку**. Публичный JavaScript сайта не получает GitHub-токен.

## Защита

- Cloudflare Access JWT: проверка RS256 подписи по JWKS, issuer, audience, срока действия и точного email владельца.
- Проверка точного Origin сайта.
- Серверный allowlist репозиториев.
- Имя целевой ветки обязательно начинается с `katarina/`.
- Для каждого файла обязательны `approved: true`, ожидаемый blob SHA и полный новый UTF-8 текст.
- Перед записью повторно сверяются SHA базовой ветки и каждого файла.
- Не более 5 файлов в пакете, до 45 KB каждый.
- Один commit создаётся от проверенного base commit, затем создаётся новая ветка.
- Базовая ветка не обновляется; PR не открывается и не сливается.
- Файлы workflow GitHub Actions и `.gitmodules` запрещены.

## Настройка перед запуском

1. Создать GitHub App и установить её только в нужный репозиторий.
2. Выдать минимальное право **Contents: Read and write**. Не выдавать Administration, Actions или другие ненужные разрешения.
3. В Cloudflare Worker задать vars: `GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID`, `ALLOWED_REPOSITORIES`, `APP_ORIGIN`, `ACCESS_TEAM_DOMAIN`, `ACCESS_AUD`, `OWNER_EMAIL`.
4. Сохранить приватный ключ только как Worker secret: `wrangler secret put GITHUB_APP_PRIVATE_KEY`. Парсер принимает обычный незашифрованный RSA PEM от GitHub (`BEGIN RSA PRIVATE KEY`) и PKCS#8 (`BEGIN PRIVATE KEY`); содержимое ключа не помещать в репозиторий.
5. Защитить hostname Worker через Cloudflare Access: выбрать All traffic, разрешить только владельца и проверить, что Access передаёт JWT assertion. Политика Cloudflare account сама по себе ограничивает доступ участниками аккаунта; Worker дополнительно сверяет точный OWNER_EMAIL.
6. Проверить Access и секреты, затем отдельно развернуть Worker.

## API

`POST /github/commit`:

```json
{
  "repository": "Lina1209/Katarina-",
  "baseBranch": "main",
  "baseSha": "<40-char commit SHA>",
  "branch": "katarina/review-20261226",
  "message": "Apply approved Katarina changes",
  "files": [{
    "path": "src/example.js",
    "expectedSha": "<current blob SHA>",
    "approved": true,
    "content": "complete UTF-8 file contents"
  }]
}
```

Первый вариант поддерживает обновление существующих файлов; создание и удаление файлов намеренно не включены. Запрос ограничен 300 KB.

## Статус

Worker пока не развёрнут: сначала нужно создать GitHub App, Access application и секреты. Не вставляйте PAT или приватный ключ в `index.html`, localStorage или публичный репозиторий.
