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
  let historyEnabled = false;
  let activeConversationId = null;
  let historyEpoch = 0;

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
      historyEpoch += 1;
      activeConversationId = null;
      historyEnabled = false;
      renderAuth();
      if (session) {
        loadBundle();
        loadHistorySettings();
      } else {
        bundle = null;
        renderNotes();
        renderHistory([]);
        $("historySyncConsent").checked = false;
        $("historySyncStatus").textContent = "Войди в аккаунт, чтобы включить синхронизацию.";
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
    historyEpoch += 1;
    activeConversationId = null;
    renderAuth();
    if (session) {
      await loadBundle();
      await loadHistorySettings();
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

  function historyRequestIsCurrent(userId, epoch) {
    return !!session?.user?.id && session.user.id === userId && historyEpoch === epoch;
  }

  async function loadHistorySettings() {
    if (!supabase || !session?.user?.id) return;
    const userId = session.user.id;
    const epoch = historyEpoch;
    $("historySyncArea").hidden = false;
    $("historySyncConsent").disabled = true;
    $("historySyncStatus").textContent = "Проверяю настройки синхронизации…";
    try {
      const { data, error } = await supabase.from("assistant_conversation_sync_settings")
        .select("enabled").eq("user_id", userId).eq("assistant_id", "katarina").maybeSingle();
      if (error) throw error;
      if (!historyRequestIsCurrent(userId, epoch)) return;
      historyEnabled = data?.enabled === true;
      $("historySyncConsent").checked = historyEnabled;
      $("historySyncConsent").disabled = false;
      $("historySyncStatus").textContent = historyEnabled
        ? "Синхронизация включена. Сохраняются только текст диалога и ответ; вложения не копируются."
        : "Синхронизация выключена. Ничего из диалогов не отправляется в облачную историю.";
      if (historyEnabled) await loadHistory();
      else renderHistory([]);
    } catch (error) {
      if (!historyRequestIsCurrent(userId, epoch)) return;
      historyEnabled = false;
      $("historySyncConsent").checked = false;
      $("historySyncConsent").disabled = true;
      $("historySyncStatus").textContent = "Схема синхронизации ещё не включена в Supabase (миграция 0049). Личная память заметок работает отдельно.";
      renderHistory([]);
      console.warn("Katarina cloud history is unavailable:", error);
    }
  }

  async function changeHistoryConsent(enabled) {
    if (!session?.user?.id || !supabase) return;
    const userId = session.user.id;
    const epoch = historyEpoch;
    $("historySyncConsent").disabled = true;
    try {
      const { error } = await supabase.from("assistant_conversation_sync_settings").upsert({
        user_id: userId, assistant_id: "katarina", enabled,
        updated_at: new Date().toISOString()
      }, { onConflict: "user_id,assistant_id" });
      if (error) throw error;
      if (!historyRequestIsCurrent(userId, epoch)) return;
      historyEnabled = enabled;
      activeConversationId = null;
      $("historySyncStatus").textContent = enabled
        ? "Синхронизация включена. Новые текстовые диалоги будут доступны после входа на другом устройстве."
        : "Синхронизация выключена. Ранее сохранённая история не удалена.";
      if (enabled) await loadHistory();
      else renderHistory([]);
    } catch (error) {
      if (historyRequestIsCurrent(userId, epoch)) {
        $("historySyncConsent").checked = !enabled;
        $("historySyncStatus").textContent = "Не удалось изменить согласие: " + error.message;
      }
    } finally {
      if (historyRequestIsCurrent(userId, epoch)) $("historySyncConsent").disabled = false;
    }
  }

  function renderHistory(rows) {
    const list = $("historyConversationList");
    if (!list) return;
    list.replaceChildren();
    for (const conversation of rows || []) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = conversation.title || "Новый диалог";
      button.style.cssText = "text-align:left;white-space:normal";
      button.addEventListener("click", () => openHistoryConversation(conversation.id));
      list.append(button);
    }
    if (!(rows || []).length) {
      const empty = document.createElement("div");
      empty.className = "memory-muted";
      empty.textContent = historyEnabled ? "Сохранённых диалогов пока нет." : "История пока не синхронизируется.";
      list.append(empty);
    }
  }

  async function loadHistory() {
    if (!historyEnabled || !supabase || !session?.user?.id) return;
    const userId = session.user.id;
    const epoch = historyEpoch;
    const { data, error } = await supabase.from("assistant_conversations")
      .select("id,title,updated_at").eq("user_id", userId).eq("assistant_id", "katarina")
      .order("updated_at", { ascending: false }).limit(30);
    if (error) throw error;
    if (!historyRequestIsCurrent(userId, epoch)) return;
    renderHistory(data || []);
  }

  async function openHistoryConversation(conversationId) {
    if (!historyEnabled || !session?.user?.id || !supabase) return;
    const userId = session.user.id;
    const epoch = historyEpoch;
    try {
      const { data: conversation, error: conversationError } = await supabase.from("assistant_conversations")
        .select("id,title").eq("id", conversationId).eq("user_id", userId)
        .eq("assistant_id", "katarina").maybeSingle();
      if (conversationError) throw conversationError;
      if (!conversation || !historyRequestIsCurrent(userId, epoch)) return;
      const { data, error } = await supabase.from("assistant_messages")
        .select("id,role,content,created_at").eq("conversation_id", conversationId)
        .eq("user_id", userId).order("created_at", { ascending: true }).limit(100);
      if (error) throw error;
      if (!historyRequestIsCurrent(userId, epoch)) return;
      activeConversationId = conversationId;
      window.dispatchEvent(new CustomEvent("katarina:history-loaded", {
        detail: { title: conversation.title, messages: data || [] }
      }));
      $("historySyncStatus").textContent = "Открыт сохранённый диалог: " + (conversation.title || "Новый диалог");
    } catch (error) {
      if (historyRequestIsCurrent(userId, epoch)) $("historySyncStatus").textContent = "Не удалось открыть диалог: " + error.message;
    }
  }

  function startNewHistoryConversation() {
    activeConversationId = null;
    window.dispatchEvent(new CustomEvent("katarina:history-loaded", {
      detail: { title: "Новый диалог", messages: [] }
    }));
    $("historySyncStatus").textContent = "Начат новый диалог. Он сохранится после первого ответа, если синхронизация включена.";
  }

  async function saveTurn(userText, assistantText) {
    if (!historyEnabled || !supabase || !session?.user?.id) return;
    const userId = session.user.id;
    const epoch = historyEpoch;
    try {
      if (!activeConversationId) {
        const title = String(userText || "Диалог с вложением").trim().slice(0, 72) || "Новый диалог";
        const { data, error } = await supabase.from("assistant_conversations")
          .insert({ user_id: userId, assistant_id: "katarina", title })
          .select("id").single();
        if (error) throw error;
        if (!historyRequestIsCurrent(userId, epoch)) return;
        activeConversationId = data.id;
      }
      const userContent = String(userText || "Пользователь приложил файл; содержимое файла не синхронизируется.").slice(0, 12000);
      const assistantContent = String(assistantText || "Ответ не сохранён.").slice(0, 12000);
      const { error } = await supabase.from("assistant_messages").insert([
        { conversation_id: activeConversationId, user_id: userId, role: "user", content: userContent },
        { conversation_id: activeConversationId, user_id: userId, role: "assistant", content: assistantContent }
      ]);
      if (error) throw error;
      if (!historyRequestIsCurrent(userId, epoch)) return;
      await loadHistory();
      $("historySyncStatus").textContent = "Диалог синхронизирован. Вложения и файлы не сохранялись.";
    } catch (error) {
      if (historyRequestIsCurrent(userId, epoch)) $("historySyncStatus").textContent = "Не удалось синхронизировать диалог: " + error.message;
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
    $("historySyncArea").hidden = !session;
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) say("Не удалось выйти: " + error.message);
    else {
      session = null;
      bundle = null;
      historyEpoch += 1;
      historyEnabled = false;
      activeConversationId = null;
      $("memoryConsent").checked = false;
      $("historySyncConsent").checked = false;
      $("historySyncStatus").textContent = "Войди в аккаунт, чтобы включить синхронизацию.";
      renderAuth();
      renderNotes();
      renderHistory([]);
      say("Ты вышла. Память больше не доступна на этом устройстве до следующего входа.");
    }
  }

  window.KATARINA_AUTH = {
    isSignedIn: () => !!session?.access_token,
    isReady: () => !!session?.access_token && bundle?.assistant_id === "katarina" && bundle?.enabled === true,
    saveTurn,
    newConversation: startNewHistoryConversation,
    async chat(message, history = []) {
      if (!this.isSignedIn()) throw new Error("Сначала войди в аккаунт, чтобы использовать облачный ИИ.");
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
  $("historySyncConsent").addEventListener("change", (event) => changeHistoryConsent(event.target.checked));
  $("historyNewConversation").addEventListener("click", startNewHistoryConversation);

  config = { ...DEFAULT_CONFIG, ...readConfig() };
  $("memoryApiUrl").value = config.apiUrl || "";
  $("memorySupabaseUrl").value = config.supabaseUrl || "";
  $("memoryPublishableKey").value = config.publishableKey || "";
  if (connectClient()) refreshSession();
  else say("Чтобы включить личную память, сначала подключи защищённый API и Supabase Auth.");
})();
