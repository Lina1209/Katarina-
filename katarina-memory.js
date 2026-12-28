(() => {
  "use strict";

  const STORAGE_KEY = "katarina-memory-connection-v1";
  const DEFAULT_CONFIG = {
    apiUrl: "https://pwa-studio-creative-ai.onrender.com",
    supabaseUrl: "https://kpfhliahuhdwskldilrl.supabase.co",
    publishableKey: "sb_publishable_611RALkofnTDICDLtDAjrA_zH9BVxrK"
  };
  const $ = (id) => document.getElementById(id);
  const status = $("memoryStatus");
  if (!status) return;

  let config = {};
  let supabase = null;
  let session = null;
  let bundle = null;
  let busy = false;
  let authSubscription = null;
  let bundleRequestId = 0;

  function say(message) {
    status.textContent = message;
  }

  function readConfig() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function validHttpsOrLocal(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || ["localhost", "127.0.0.1"].includes(url.hostname);
    } catch {
      return false;
    }
  }

  function apiBase() {
    return String(config.apiUrl || "").replace(/\/+$/, "");
  }

  function connectClient() {
    if (!window.supabase?.createClient || !validHttpsOrLocal(config.supabaseUrl) ||
        !config.publishableKey || !validHttpsOrLocal(config.apiUrl)) {
      authSubscription?.unsubscribe?.();
      authSubscription = null;
      bundleRequestId += 1;
      busy = false;
      supabase = null;
      session = null;
      bundle = null;
      renderAuth();
      renderNotes();
      return false;
    }
    try {
      authSubscription?.unsubscribe?.();
      authSubscription = null;
      bundleRequestId += 1;
      busy = false;
      session = null;
      bundle = null;
      renderAuth();
      renderNotes();
      supabase = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
      });
      const subscription = supabase.auth.onAuthStateChange((_event, nextSession) => {
        bundleRequestId += 1;
        busy = false;
        session = nextSession;
        bundle = null;
        renderAuth();
        renderNotes();
        if (session) loadBundle();
      });
      authSubscription = subscription?.data?.subscription || subscription?.subscription || null;
      return true;
    } catch (error) {
      authSubscription?.unsubscribe?.();
      supabase = null;
      authSubscription = null;
      bundleRequestId += 1;
      busy = false;
      session = null;
      bundle = null;
      renderAuth();
      renderNotes();
      say("Не удалось создать подключение Supabase: " + error.message);
      return false;
    }
  }

  function saveConfig() {
    config = {
      apiUrl: $("memoryApiUrl").value.trim(),
      supabaseUrl: $("memorySupabaseUrl").value.trim(),
      publishableKey: $("memoryPublishableKey").value.trim()
    };
    if (!validHttpsOrLocal(config.apiUrl) || !validHttpsOrLocal(config.supabaseUrl) || !config.publishableKey) {
      say("Проверь адреса API и Supabase (нужен HTTPS) и публичный ключ. Service-role key сюда не вводи.");
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (error) {
      say("Не удалось сохранить настройки в браузере: " + error.message);
      return;
    }
    if (!connectClient()) {
      say("Не удалось подключить Supabase Auth. Проверь адрес и публичный ключ.");
      return;
    }
    say("Подключение сохранено на этом устройстве. Теперь можно запросить ссылку входа.");
    refreshSession();
  }

  async function refreshSession() {
    if (!supabase) return;
    const client = supabase;
    try {
      const { data, error } = await client.auth.getSession();
      if (client !== supabase) return;
      if (error) {
        say("Ошибка проверки входа: " + error.message);
        return;
      }
      bundleRequestId += 1;
      busy = false;
      session = data.session;
      bundle = null;
      renderAuth();
      renderNotes();
      if (session) await loadBundle();
    } catch (error) {
      if (client === supabase) say("Не удалось проверить вход: " + error.message);
    }
  }

  async function sendLoginLink() {
    if (!supabase) {
      say("Сначала сохрани настройки подключения.");
      return;
    }
    const email = $("memoryEmail").value.trim();
    if (!email) {
      say("Введи email для входа.");
      return;
    }
    say("Отправляю безопасную ссылку для входа…");
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.href.split("#")[0] }
      });
      say(error ? "Не удалось отправить ссылку: " + error.message : "Ссылка для входа отправлена на почту. Открой её на этом устройстве.");
    } catch (error) {
      say("Не удалось отправить ссылку: " + error.message);
    }
  }

  async function request(path, options = {}, accessToken = session?.access_token) {
    if (!accessToken) throw new Error("Сначала войди в свой аккаунт.");
    const response = await fetch(apiBase() + "/api/assistant-memory/katarina" + path, {
      ...options,
      headers: {
        "Authorization": "Bearer " + accessToken,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.detail || data.message || ("HTTP " + response.status);
      throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
    }
    return data;
  }

  async function loadBundle() {
    if (!session?.access_token || busy) return;
    const token = session.access_token;
    const requestId = ++bundleRequestId;
    busy = true;
    say("Проверяю защищённую память…");
    try {
      const nextBundle = await request("", {}, token);
      if (requestId !== bundleRequestId || session?.access_token !== token) return;
      bundle = nextBundle;
      $("memoryConsentRow").hidden = false;
      $("memoryConsent").checked = bundle.enabled === true;
      $("memoryNotesArea").hidden = false;
      renderNotes();
      say(bundle.enabled ? "Память включена. Сохраняются только заметки, которые ты добавишь сама." : "Вход выполнен. Память пока выключена — включи согласие, если хочешь.");
    } catch (error) {
      if (requestId !== bundleRequestId || session?.access_token !== token) return;
      bundle = null;
      $("memoryConsentRow").hidden = true;
      $("memoryNotesArea").hidden = true;
      const message = error.message.includes("503") || error.message.toLowerCase().includes("disabled")
        ? "Вход выполнен, но серверная память ещё не включена. Данные не записываются."
        : "Не удалось загрузить память: " + error.message;
      say(message);
    } finally {
      if (requestId === bundleRequestId) {
        busy = false;
        renderAuth();
      }
    }
  }

  async function changeConsent(enabled) {
    const token = session?.access_token;
    if (!token) return;
    try {
      await request("/consent", { method: "PUT", body: JSON.stringify({ enabled }) }, token);
      if (session?.access_token !== token) return;
      if (bundle) bundle.enabled = enabled;
      renderNotes();
      say(enabled ? "Согласие включено. Добавляй только те заметки, которые хочешь сохранить." : "Память выключена. Ранее сохранённые заметки не удалены.");
    } catch (error) {
      $("memoryConsent").checked = !enabled;
      say("Не удалось изменить согласие: " + error.message);
    }
  }

  async function addNote() {
    const content = $("memoryNote").value.trim();
    const token = session?.access_token;
    if (!content) return say("Сначала напиши заметку.");
    if (!token) return say("Сначала войди в свой аккаунт.");
    try {
      await request("/notes", { method: "POST", body: JSON.stringify({ category: "project", content }) }, token);
      if (session?.access_token !== token) return;
      $("memoryNote").value = "";
      await loadBundle();
    } catch (error) {
      say("Не удалось сохранить заметку: " + error.message);
    }
  }

  async function deleteNote(id) {
    if (!window.confirm("Удалить эту заметку из памяти Катарины?")) return;
    const token = session?.access_token;
    if (!token) return;
    try {
      await request("/notes/" + encodeURIComponent(id), { method: "DELETE" }, token);
      if (session?.access_token !== token) return;
      await loadBundle();
    } catch (error) {
      say("Не удалось удалить заметку: " + error.message);
    }
  }

  function renderNotes() {
    const area = $("memoryNotes");
    if (!area) return;
    area.replaceChildren();
    const notes = bundle?.notes || [];
    for (const note of notes) {
      const row = document.createElement("div");
      row.className = "memory-note";
      const text = document.createElement("span");
      text.textContent = note.content || "";
      const remove = document.createElement("button");
      remove.type = "button";
      remove.textContent = "Удалить";
      remove.addEventListener("click", () => deleteNote(note.id));
      row.append(text, remove);
      area.append(row);
    }
    if (!notes.length) {
      const empty = document.createElement("div");
      empty.className = "memory-muted";
      empty.textContent = "Сохранённых заметок пока нет.";
      area.append(empty);
    }
    $("memoryNotesArea").hidden = !session;
  }

  function renderAuth() {
    $("memorySendLink").hidden = !!session;
    $("memorySignOut").hidden = !session;
    $("memoryEmail").disabled = !!session;
    $("memoryConsentRow").hidden = !session || !bundle;
    $("memoryNotesArea").hidden = !session || !bundle;
  }

  async function signOut() {
    if (!supabase) return;
    const client = supabase;
    try {
      const { error } = await client.auth.signOut();
      if (client !== supabase) return;
      if (error) say("Не удалось выйти: " + error.message);
      else {
      bundleRequestId += 1;
      busy = false;
      session = null;
      bundle = null;
      $("memoryConsent").checked = false;
      renderAuth();
      renderNotes();
        say("Ты вышла. Память больше не доступна на этом устройстве до следующего входа.");
      }
    } catch (error) {
      say("Не удалось выйти: " + error.message);
    }
  }

  function getContextNotes(query = "") {
    if (!session?.access_token || bundle?.assistant_id !== "katarina" || bundle.enabled !== true || !Array.isArray(bundle.notes)) return [];
    const notes = bundle.notes.filter(note => typeof note?.content === "string").map(note => note.content.trim()).filter(Boolean);
    if (!notes.length) return [];
    if (/мои заметки|сохран[её]нн.*заметк|что ты помнишь|свой опыт/i.test(String(query))) return notes.slice(-8);
    const words = String(query).toLocaleLowerCase("ru-RU").match(/[a-zа-яё0-9-]{5,}/gi) || [];
    if (!words.length) return [];
    return notes.filter(note => words.some(word => note.toLocaleLowerCase("ru-RU").includes(word))).slice(-5);
  }

  window.KATARINA_AUTH = {
    isSignedIn: () => !!session?.access_token,
    isReady: () => !!session?.access_token && bundle?.assistant_id === "katarina",
    getContextNotes,
    async chat(message, history = []) {
      if (!this.isReady()) throw new Error("Защищённая память Катарины ещё не подключена на сервере.");
      const response = await fetch(apiBase() + "/api/chat", {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + session.access_token,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          assistant_id: "katarina",
          message,
          history: history.slice(-20)
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = data.detail || data.message || ("HTTP " + response.status);
        throw new Error(typeof detail === "string" ? detail : JSON.stringify(detail));
      }
      return data;
    }
  };

  $("memorySaveConfig").addEventListener("click", saveConfig);
  $("memorySendLink").addEventListener("click", sendLoginLink);
  $("memorySignOut").addEventListener("click", signOut);
  $("memoryConsent").addEventListener("change", (event) => changeConsent(event.target.checked));
  $("memoryAddNote").addEventListener("click", addNote);

  config = { ...DEFAULT_CONFIG, ...readConfig() };
  $("memoryApiUrl").value = config.apiUrl || "";
  $("memorySupabaseUrl").value = config.supabaseUrl || "";
  $("memoryPublishableKey").value = config.publishableKey || "";
  if (connectClient()) refreshSession();
  else say("Чтобы включить личную память, сначала подключи защищённый API и Supabase Auth.");
})();
