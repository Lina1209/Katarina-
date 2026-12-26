# Развёртывание защищённого Worker Катарины

Эта инструкция обновляет только Worker `katarina-github-write`. Она не публикует сайт, не меняет ветку `main`, не открывает PR и не запускает merge.

## Перед началом

Проверки исходников в GitHub Actions должны быть зелёными. Исходник Worker находится в этой feature-ветке:

`cloudflare/katarina-github-write/src/index.js`

Рабочая ветка: `katarina/secure-read-api-20261226`.

## Cloudflare Dashboard

1. Открой Workers & Pages → Workers → `katarina-github-write`.
2. Сначала открой Settings → Variables and Secrets и проверь наличие variables:
   - `APP_ORIGIN` = `https://lina1209.github.io`
   - `ALLOWED_REPOSITORIES` = `Lina1209/Katarina-`
   - `ALLOWED_BRANCH_PREFIX` = `katarina/`
   - `ACCESS_TEAM_DOMAIN`
   - `ACCESS_AUD`
   - `OWNER_EMAIL` = точный email владельца, настроенный в Access.
3. Убедись, что secrets `GITHUB_APP_ID`, `GITHUB_INSTALLATION_ID` и `GITHUB_APP_PRIVATE_KEY` существуют. Не вставляй значения секретов в GitHub, чат или обычные variables.
4. Открой Edit code. Замени код Worker полным содержимым файла `cloudflare/katarina-github-write/src/index.js` из указанной feature-ветки.
5. Сверь, что все variables и secrets сохранены, затем нажми Save and Deploy.
6. После развёртывания проверь Worker через авторизованную страницу Катарины. Не проверяй защищённые маршруты публичным запросом без Cloudflare Access: отказ в таком запросе ожидаем.

## Критерии приёмки

- Без Cloudflare Access запросы к защищённым маршрутам отклоняются.
- Вход владельца через Access проходит только с настроенным email и audience.
- Из приложения с origin `https://lina1209.github.io` доступны чтение веток/дерева/файла.
- Запись не меняет `main`: она создаёт только новую ветку с префиксом `katarina/`.
- Перед записью приложение показывает diff и требует отдельного подтверждения.
- При ошибке Access, GitHub App или устаревшем SHA приложение показывает отказ, а не сообщает об успешной записи.

## Важно

Worker deployment и публикация GitHub Pages — разные операции. Не включай автоматическое слияние или публикацию feature-ветки. Сначала проверь авторизованное чтение, затем отдельно проверь тестовую запись в новую ветку.
