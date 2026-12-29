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
  let assistantSpaceReady = false;
  let busy = false;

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
      supabase = null;
      return false;
    }
    supabase = window.supabase.createClient(config.supabaseUrl, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    supabase.auth.onAuthStateChange((_event, nextSession) => {
      session = nextSession;
      renderAuth();
      if (session) {
        checkAssistantSpace();
        loadBundle();
      } else {
        bundle = null;
        assistantSpaceReady = false;
        renderNotes();
      }
    });
    return true;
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
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    if (!connectClient()) {
      say("Не удалось подключить Supabase Auth. Проверь адрес и публичный ключ.");
      return;
    }
    say("Подключение сохранено на этом устройстве. Теперь можно запросить ссылку входа.");
    refreshSession();
  }

  async function refreshSession() {
    if (!supabase) return;
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      say("Ошибка проверки входа: " + error.message);
      return;
    }
    session = data.session;
    renderAuth();
    if (session) {
      await checkAssistantSpace();
      await loadBundle();
    } else {
      assistantSpaceReady = false;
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
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.href.split("#")[0] }
    });
    say(error ? "Не удалось отправить ссылку: " + error.message : "Ссылка для входа отправлена на почту. Открой её на этом устройстве.");
  }

  async function checkAssistantSpace() {
    assistantSpaceReady = false;
    if (!session?.access_token) return false;
    try {
      const response = await fetch(apiBase() + "/api/assistant-spaces/status", {
        headers: { "Authorization": "Bearer " + session.access_token }
      });
      const data = await response.json().catch(() => ({}));
      assistantSpaceReady = response.ok && Array.isArray(data.spaces) && data.spaces.includes("katarina");
    } catch (error) {
      console.warn("Katarina assistant-space status unavailable:", error);
    }
    return assistantSpaceReady;
  }

  async function request(path, options = {}) {
    if (!session?.access_token) throw new Error("Сначала войди в свой аккаунт.");
    const response = await fetch(apiBase() + "/api/assistant-memory/katarina" + path, {
      ...options,
      headers: {
        "Authorization": "Bearer " + session.access_token,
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
    if (!session || busy) return;
    busy = true;
    say("Проверяю защищённую память…");
    try {
      bundle = await request("");
      $("memoryConsentRow").hidden = false;
      $("memoryConsent").checked = bundle.enabled === true;
      $("memoryNotesArea").hidden = false;
      renderNotes();
      say(bundle.enabled ? "Память включена. Сохраняются только заметки, которые ты добавишь сама." : "Вход выполнен. Память пока выключена — включи согласие, если хочешь.");
    } catch (error) {
      bundle = null;
      $("memoryConsentRow").hidden = true;
      $("memoryNotesArea").hidden = true;
      const message = error.message.includes("503") || error.message.toLowerCase().includes("disabled")
        ? "Вход выполнен, но серверная память ещё не включена. Данные не записываются."
        : "Не удалось загрузить память: " + error.message;
      say(message);
    } finally {
      busy = false;
      renderAuth();
    }
  }

  async function changeConsent(enabled) {
    if (!session) return;
    try {
      await request("/consent", { method: "PUT", body: JSON.stringify({ enabled }) });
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
    if (!content) return say("Сначала напиши заметку.");
    try {
      await request("/notes", { method: "POST", body: JSON.stringify({ category: "project", content }) });
      $("memoryNote").value = "";
      await loadBundle();
    } catch (error) {
      say("Не удалось сохранить заметку: " + error.message);
    }
  }

  async function deleteNote(id) {
    if (!window.confirm("Удалить эту заметку из памяти Катарины?")) return;
    try {
      await request("/notes/" + encodeURIComponent(id), { method: "DELETE" });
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
    const { error } = await supabase.auth.signOut();
    if (error) say("Не удалось выйти: " + error.message);
    else {
      session = null;
      bundle = null;
      $("memoryConsent").checked = false;
      renderAuth();
      renderNotes();
      say("Ты вышла. Память больше не доступна на этом устройстве до следующего входа.");
    }
  }

  window.KATARINA_AUTH = {
    isSignedIn: () => !!session?.access_token,
    isReady: () => !!session?.access_token && assistantSpaceReady,
    async chat(message, history = []) {
      if (!this.isReady()) throw new Error("Серверный чат Катарины сейчас недоступен или не включён.");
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
