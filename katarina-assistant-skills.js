/**
 * Katarina Assistant Skills
 * Погода (Open-Meteo, без ключа), время, расчёты и другие навыки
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

  async function getWeather(city) {
    const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=ru`).then(r => r.json());
    if (!geo.results?.[0]) throw new Error("город не найден");
    const { latitude, longitude, name, country } = geo.results[0];

    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=3`;
    const data = await fetch(url).then(r => r.json());
    const c = data.current;

    const desc = WMO[c.weather_code] || "неизвестно";
    let reply = `Погода в ${name}${country ? ", " + country : ""}:\n`;
    reply += `Сейчас ${Math.round(c.temperature_2m)}°C (ощущается как ${Math.round(c.apparent_temperature)}°C), ${desc}.\n`;
    reply += `Влажность ${c.relative_humidity_2m}%, ветер ${Math.round(c.wind_speed_10m)} км/ч.\n\n`;

    if (data.daily) {
      reply += "На ближайшие дни:\n";
      for (let i = 0; i < Math.min(3, data.daily.time.length); i++) {
        const d = data.daily.time[i];
        const max = Math.round(data.daily.temperature_2m_max[i]);
        const min = Math.round(data.daily.temperature_2m_min[i]);
        const code = data.daily.weather_code[i];
        reply += `• ${d}: ${min}…${max}°C, ${WMO[code] || ""}\n`;
      }
    }
    return reply.trim();
  }

  function extractCity(text) {
    const m = text.match(/(?:погод[аеуы]|температур[аеуы]|какая погода)\s*(?:в|для)?\s*([а-яёa-z\s\-]+?)(?:\?|$)/i);
    if (m) return m[1].trim();
    if (/семей|semey|semej/i.test(text)) return "Semey";
    if (/алмат|almaty/i.test(text)) return "Almaty";
    if (/астан|astana|nur-sultan/i.test(text)) return "Astana";
    if (/москв|moscow/i.test(text)) return "Moscow";
    return null;
  }

  function handleTimeDate(text) {
    const now = new Date();
    const lower = text.toLowerCase();
    if (/который час|сколько времени|время сейчас|текущее время/.test(lower)) {
      return `Сейчас ${now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}.`;
    }
    if (/какой сегодня день|какое число|сегодняшняя дата|какой день/.test(lower)) {
      return `Сегодня ${now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}.`;
    }
    return null;
  }

  function handleCalc(text) {
    const m = text.match(/посчитай|сколько будет|вычисли|калькулятор\s+(.+)/i);
    if (!m) return null;
    const expr = m[1].replace(/[^\d+\-*/().]/g, "");
    if (!expr) return null;
    try {
      const result = Function(`"use strict"; return (${expr})`)();
      if (typeof result === "number" && isFinite(result))
        return `Результат: ${result}`;
    } catch {}
    return null;
  }

  async function skillRouter(text) {
    const lower = (text || "").toLowerCase();

    if (/погод|температур|weather|forecast|прогноз/.test(lower)) {
      const city = extractCity(text) || "Semey";
      try {
        return await getWeather(city);
      } catch (e) {
        return `Не получилось узнать погоду для «${city}». Попробуй уточнить город.`;
      }
    }

    const td = handleTimeDate(text);
    if (td) return td;

    const calc = handleCalc(text);
    if (calc) return calc;

    if (/навык|что умеешь|что можешь|возможности|чем можешь помочь/.test(lower)) {
      return "Я умею:\n• Погода в реальном времени (любой город)\n• Время и дата\n• Простые расчёты\n• Диалог и идеи\n• Память о тебе\n• Бесплатные модели (Groq / Gemini / OpenRouter)\n• Поиск в интернете (если ключи Serper/Tavily)\n• Эмоции и речь аватара\n\nСпроси, например: «Какая погода в Семее?» или «Посчитай 15 * 8».";
    }

    if (/привет|здравств|хай|добрый|лелай|людмила/.test(lower)) {
      return "Привет, Людмила! Я Катарина, твой помощник. Чем займёмся? Могу рассказать погоду, помочь с идеями или просто поговорить.";
    }

    return null;
  }

  window.KatarinaAssistant = { skillRouter, getWeather };
  console.info("Katarina Assistant Skills loaded");
})();
