/**
 * Katarina Assistant Skills v2
 * Погода, курсы валют, новости, поиск, время, расчёты
 */
(() => {
  "use strict";

  const WMO = {
    0: "ясно", 1: "преимущественно ясно", 2: "переменная облачность", 3: "пасмурно",
    45: "туман", 48: "изморозь",
    51: "морось", 53: "морось", 55: "сильная морось",
    61: "небольшой дождь", 63: "дождь", 65: "сильный дождь",
    71: "небольшой снег", 73: "снег", 75: "сильный снег",
    80: "ливень", 81: "сильный ливень", 82: "очень сильный ливень",
    95: "гроза", 96: "гроза с градом", 99: "сильная гроза"
  };

  function loadKeys() {
    try { return JSON.parse(localStorage.getItem("katarina-free-keys-v1") || "{}"); }
    catch { return {}; }
  }

  async function getWeather(city) {
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru`).then(r => r.json());
    if (!geo.results?.[0]) throw new Error("город не найден");
    const { latitude, longitude, name, country } = geo.results[0];
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=3`;
    const data = await fetch(url).then(r => r.json());
    const c = data.current;
    const desc = WMO[c.weather_code] || "неизвестно";
    let reply = `Погода в ${name}${country ? ", " + country : ""}:\nСейчас ${Math.round(c.temperature_2m)}°C (ощущается ${Math.round(c.apparent_temperature)}°C), ${desc}.\nВлажность ${c.relative_humidity_2m}%, ветер ${Math.round(c.wind_speed_10m)} км/ч.\n\n`;
    if (data.daily) {
      reply += "На ближайшие дни:\n";
      for (let i = 0; i < Math.min(3, data.daily.time.length); i++) {
        reply += `• ${data.daily.time[i]}: ${Math.round(data.daily.temperature_2m_min[i])}…${Math.round(data.daily.temperature_2m_max[i])}°C, ${WMO[data.daily.weather_code[i]] || ""}\n`;
      }
    }
    return reply.trim();
  }

  async function getRates(base = "USD", targets = ["EUR", "RUB", "KZT", "GBP"]) {
    const url = `https://api.frankfurter.dev/v2/rates?base=${base}&quotes=${targets.join(",")}`;
    const data = await fetch(url).then(r => r.json());
    if (!data.rates) throw new Error("нет данных");
    let reply = `Курсы относительно ${base} (на ${data.date || "сегодня"}):\n`;
    for (const [cur, rate] of Object.entries(data.rates)) {
      reply += `• 1 ${base} = ${rate.toFixed(4)} ${cur}\n`;
    }
    return reply.trim();
  }

  async function searchWeb(query) {
    const keys = loadKeys();
    if (keys.serper) {
      const res = await fetch("https://google.serper.dev/search", {
        method: "POST",
        headers: { "X-API-KEY": keys.serper, "Content-Type": "application/json" },
        body: JSON.stringify({ q: query, num: 5 })
      });
      if (res.ok) {
        const data = await res.json();
        const items = (data.organic || []).slice(0, 4);
        if (items.length) {
          let reply = `Поиск «${query}»:\n`;
          items.forEach((it, i) => {
            reply += `${i + 1}. ${it.title}\n${it.snippet || ""}\n${it.link}\n\n`;
          });
          return reply.trim();
        }
      }
    }
    if (keys.tavily) {
      const res = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: keys.tavily, query, max_results: 4, search_depth: "basic" })
      });
      if (res.ok) {
        const data = await res.json();
        const items = (data.results || []).slice(0, 4);
        if (items.length) {
          let reply = `Поиск «${query}»:\n`;
          items.forEach((it, i) => {
            reply += `${i + 1}. ${it.title}\n${(it.content || "").slice(0, 180)}\n${it.url}\n\n`;
          });
          return reply.trim();
        }
      }
    }
    return null;
  }

  function extractCity(text) {
    const lower = (text || "").toLowerCase();
    if (/семе|semey|semej/i.test(lower)) return "Semey";
    if (/алмат|almaty/i.test(lower)) return "Almaty";
    if (/астан|astana|nur-sultan/i.test(lower)) return "Astana";
    if (/москв|moscow/i.test(lower)) return "Moscow";
    const m = text.match(/(?:погод[аеуы]|температур[аеуы]|какая погода)\s*(?:в|для)?\s*([а-яёa-z\s\-]+?)(?:\?|$)/i);
    if (m) return m[1].trim();
    return null;
  }

  function handleTimeDate(text) {
    const now = new Date();
    const lower = text.toLowerCase();
    if (/который час|сколько времени|время сейчас|текущее время/.test(lower))
      return `Сейчас ${now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}.`;
    if (/какой сегодня день|какое число|сегодняшняя дата|какой день/.test(lower))
      return `Сегодня ${now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`;
    return null;
  }

  function handleCalc(text) {
    const m = text.match(/посчитай|сколько будет|вычисли|калькулятор\s+(.+)/i);
    if (!m) return null;
    const expr = m[1].replace(/[^\d+\-*/().]/g, "");
    if (!expr) return null;
    try {
      const result = Function(`"use strict"; return (${expr})`)();
      if (typeof result === "number" && isFinite(result)) return `Результат: ${result}`;
    } catch {}
    return null;
  }

  async function skillRouter(text) {
    const lower = (text || "").toLowerCase();

    if (/погод|температур|weather|forecast|прогноз погод/.test(lower)) {
      const city = extractCity(text) || "Semey";
      try { return await getWeather(city); }
      catch { return `Не получилось узнать погоду для «${city}». Уточни город.`; }
    }

    if (/курс|валют|доллар|евро|рубл|тенге|exchange|rate/.test(lower)) {
      try { return await getRates("USD", ["EUR", "RUB", "KZT", "GBP", "CNY"]); }
      catch { return "Не получилось получить курсы. Попробуй позже."; }
    }

    if (/новост|news|что происходит|последние события|найди|поиск|search|исследуй|проверь/.test(lower)) {
      const q = text.replace(/^(найди|поиск|исследуй|проверь|новости|что происходит)\s*/i, "").trim() || "новости сегодня";
      const result = await searchWeb(q);
      if (result) return result;
      return "Для новостей и поиска добавь ключ Serper или Tavily в панели. Тогда я смогу искать актуальную информацию.";
    }

    const td = handleTimeDate(text);
    if (td) return td;

    const calc = handleCalc(text);
    if (calc) return calc;

    if (/навык|что умеешь|что можешь|возможности|чем можешь помочь/.test(lower)) {
      return "Я умею:\n• Погода в реальном времени\n• Курсы валют (USD, EUR, RUB, KZT и др.)\n• Новости и поиск (если ключи Serper/Tavily)\n• Время и дата\n• Простые расчёты\n• Подробный диалог и идеи\n• Память о тебе\n• Бесплатные модели\n\nПримеры: «Погода в Семее», «Курс доллара», «Найди новости про ИИ».";
    }

    if (/привет|здравств|хай|добрый|лелай|людмила/.test(lower)) {
      return "Привет, Людмила! Я Катарина, твой помощник. Могу рассказать погоду, курсы валют, найти информацию или просто поговорить. Что нужно?";
    }

    return null;
  }

  window.KatarinaAssistant = { skillRouter, getWeather, getRates, searchWeb };
  console.info("Katarina Assistant Skills v2 loaded");
})();
