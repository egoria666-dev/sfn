var p1 = "https://";
var p2 = "rewudcourfxpwkxpqdhw";
var p3 = ".supabase.co";
var SUPABASE_URL = p1 + p2 + p3;
var SUPABASE_KEY = "sb_publishable_nCG5Ta6J74-M_yoUe4sMcw_2wNsoHVz";
var ADMIN_PASS = "2222";

var allFiles = new Array();
var currentCategory = "GAME";
var currentRoom = "Общий зал";
var currentUser = null;
var pendingGuardUser = null;

var apiHeaders = { "apikey": SUPABASE_KEY, "Content-Type": "application/json" };

function makeUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0;
    var v = c === "x" ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function el(tag, cls, text) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}

function updateClock() {
  var now = new Date();
  var hh = String(now.getHours()).padStart(2, "0");
  var mm = String(now.getMinutes()).padStart(2, "0");
  document.getElementById("clock-txt").textContent = hh + ":" + mm;
}
setInterval(updateClock, 15000);
updateClock();

function loadSession() {
  try {
    var saved = localStorage.getItem("funclub_user");
    if (saved) currentUser = JSON.parse(saved);
  } catch (e) {}
  applyAuthUI();
}

function applyAuthUI() {
  var isLogged = Boolean(currentUser && currentUser.nick);
  document.getElementById("m-tab-chat").classList.toggle("hidden", !isLogged);
  document.getElementById("m-tab-upload").classList.toggle("hidden", !isLogged);
  document.getElementById("m-tab-account").classList.toggle("hidden", !isLogged);
  document.getElementById("m-tab-auth").classList.toggle("hidden", isLogged);

  document.getElementById("user-badge").textContent = isLogged ? ("👤 " + currentUser.nick) : "Гость";
  document.getElementById("sk-left").textContent = isLogged ? "Аккаунт" : "Вход";
  document.getElementById("sk-left").onclick = function() { openMainTab(isLogged ? "account" : "auth"); };

  if (isLogged) {
    document.getElementById("chat-my-nick").textContent = currentUser.nick;
    document.getElementById("acc-nick-val").textContent = currentUser.nick;
    document.getElementById("acc-email-val").textContent = currentUser.email;
    var gs = document.getElementById("acc-guard-state");
    gs.textContent = currentUser.guard_enabled ? "ВКЛЮЧЕНА 🛡️" : "Выключена";
    gs.style.color = currentUser.guard_enabled ? "#008833" : "#cc0000";
    document.getElementById("acc-guard-q").value = currentUser.guard_question || "";
  }
}

function openMainTab(tab) {
  if (!currentUser && (tab === "chat" || tab === "upload" || tab === "account")) {
    tab = "auth";
  }
  var tabs = new Array("files", "chat", "upload", "notif", "auth", "account");
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs.at(i);
    document.getElementById("sec-" + t).classList.toggle("hidden", t !== tab);
    document.getElementById("m-tab-" + t).classList.toggle("active", t === tab);
  }
  var titles = {
    files: "Зона обмена",
    chat: "Чат-комнаты",
    upload: "Загрузка файла",
    notif: "Уведомления",
    auth: "Вход и Регистрация",
    account: "Параметры аккаунта"
  };
  document.getElementById("screen-title").textContent = titles[tab];
  if (tab === "files") { backToBookmarks(); loadFiles(); }
  if (tab === "chat") { loadInvites(); }
  if (tab === "notif") { loadInvites(); }
}

function showAuthMode(mode) {
  document.getElementById("auth-login-box").classList.toggle("hidden", mode !== "login");
  document.getElementById("auth-reg-box").classList.toggle("hidden", mode !== "register");
  cancelFunGuardLogin();
}

function toggleRegGuard() {
  var checked = document.getElementById("reg-guard-chk").checked;
  document.getElementById("reg-guard-fields").classList.toggle("hidden", !checked);
}

function validatePassword(pass) {
  if (pass.length < 8) return "Пароль должен содержать не менее 8 символов!";
  if (!/^[A-Za-z0-9]+$/.test(pass)) return "Пароль должен состоять только из латинских букв и цифр!";
  return "";
}
async function doRegister() {
  var nick = document.getElementById("reg-nick").value.trim();
  var email = document.getElementById("reg-email").value.trim().toLowerCase();
  var pass = document.getElementById("reg-pass").value;
  var guardEnabled = document.getElementById("reg-guard-chk").checked;
  var guardQ = document.getElementById("reg-guard-q").value.trim();
  var guardA = document.getElementById("reg-guard-a").value.trim();
  var st = document.getElementById("reg-status");
  var btn = document.getElementById("btn-do-reg");

  if (nick.length < 3) { st.style.color = "#cc0000"; st.textContent = "Ник должен быть не короче 3 символов!"; return; }
  if (!email || email.indexOf("@") === -1) { st.style.color = "#cc0000"; st.textContent = "Введите корректную электронную почту!"; return; }
  var passErr = validatePassword(pass);
  if (passErr) { st.style.color = "#cc0000"; st.textContent = passErr; return; }

  if (guardEnabled && (!guardQ || !guardA)) {
    st.style.color = "#cc0000";
    st.textContent = "Для Fun Guard заполните и вопрос, и ответ!";
    return;
  }

  btn.disabled = true;
  st.style.color = "#0c4da2";
  st.textContent = "Проверяем почту и создаём аккаунт...";

  try {
    var checkEmailRes = await fetch(SUPABASE_URL + "/rest/v1/profiles?email=eq." + encodeURIComponent(email) + "&select=id", { headers: apiHeaders });
    var existingEmails = await checkEmailRes.json();
    if (existingEmails && existingEmails.length > 0) {
      st.style.color = "#cc0000";
      st.textContent = "Аккаунт на такую почту уже есть! Введите другую почту.";
      btn.disabled = false;
      return;
    }

    var checkNickRes = await fetch(SUPABASE_URL + "/rest/v1/profiles?username=eq." + encodeURIComponent(nick) + "&select=id", { headers: apiHeaders });
    var existingNicks = await checkNickRes.json();
    if (existingNicks && existingNicks.length > 0) {
      st.style.color = "#cc0000";
      st.textContent = "Этот ник уже занят! Придумайте другой ник.";
      btn.disabled = false;
      return;
    }

    var userId = makeUUID();
    var payload = {
      id: userId,
      username: nick,
      email: email,
      password: pass,
      guard_enabled: guardEnabled,
      guard_question: guardEnabled ? guardQ : "",
      guard_answer: guardEnabled ? guardA : ""
    };

    var insRes = await fetch(SUPABASE_URL + "/rest/v1/profiles", {
      method: "POST",
      headers: apiHeaders,
      body: JSON.stringify(payload)
    });
    if (!insRes.ok) throw new Error("Ошибка сохранения профиля в базу!");

    currentUser = {
      id: userId,
      nick: nick,
      email: email,
      guard_enabled: guardEnabled,
      guard_question: guardEnabled ? guardQ : "",
      guard_answer: guardEnabled ? guardA : ""
    };
    localStorage.setItem("funclub_user", JSON.stringify(currentUser));
    applyAuthUI();

    st.style.color = "#008833";
    st.textContent = "Регистрация успешна! Добро пожаловать, " + nick + "!";
    setTimeout(function() { openMainTab("files"); }, 600);
  } catch (e) {
    st.style.color = "#cc0000";
    st.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
}

async function doLogin() {
  var nick = document.getElementById("login-nick").value.trim();
  var pass = document.getElementById("login-pass").value;
  var st = document.getElementById("login-status");
  var btn = document.getElementById("btn-do-login");

  if (!nick || !pass) { st.style.color = "#cc0000"; st.textContent = "Введите логин (ник) и пароль!"; return; }
  btn.disabled = true;
  st.style.color = "#0c4da2";
  st.textContent = "Проверяем логин и пароль...";

  try {
    var profRes = await fetch(SUPABASE_URL + "/rest/v1/profiles?username=eq." + encodeURIComponent(nick) + "&select=*", { headers: apiHeaders });
    var profs = await profRes.json();
    if (!profs || !profs.length) {
      throw new Error("Пользователь с таким ником не найден!");
    }
    var userRow = profs.at(0);
    if (userRow.password !== pass) {
      throw new Error("Неверный пароль! (Помните: password123 и PASSword123 — разные пароли)");
    }

    if (userRow.guard_enabled && userRow.guard_question) {
      pendingGuardUser = userRow;
      document.getElementById("login-step-1").classList.add("hidden");
      document.getElementById("login-guard-step").classList.remove("hidden");
      document.getElementById("login-guard-q").textContent = userRow.guard_question;
      document.getElementById("login-guard-a").value = "";
      st.textContent = "";
      btn.disabled = false;
      return;
    }

    finishLoginSuccess(userRow);
  } catch (e) {
    st.style.color = "#cc0000";
    st.textContent = e.message;
  } finally {
    btn.disabled = false;
  }
}

function verifyFunGuardLogin() {
  var ans = document.getElementById("login-guard-a").value.trim();
  var st = document.getElementById("login-status");
  if (!pendingGuardUser) return;

  if (ans.toLowerCase() !== String(pendingGuardUser.guard_answer || "").trim().toLowerCase()) {
    st.style.color = "#cc0000";
    st.textContent = "Неверно!";
    return;
  }
  finishLoginSuccess(pendingGuardUser);
}

function cancelFunGuardLogin() {
  pendingGuardUser = null;
  document.getElementById("login-guard-step").classList.add("hidden");
  document.getElementById("login-step-1").classList.remove("hidden");
  document.getElementById("login-status").textContent = "";
}
function finishLoginSuccess(userRow) {
  var st = document.getElementById("login-status");
  currentUser = {
    id: userRow.id,
    nick: userRow.username,
    email: userRow.email,
    guard_enabled: Boolean(userRow.guard_enabled),
    guard_question: userRow.guard_question || "",
    guard_answer: userRow.guard_answer || ""
  };
  pendingGuardUser = null;
  localStorage.setItem("funclub_user", JSON.stringify(currentUser));
  applyAuthUI();
  st.style.color = "#008833";
  st.textContent = "Добро пожаловать, " + currentUser.nick + "!";
  document.getElementById("login-pass").value = "";
  cancelFunGuardLogin();
  setTimeout(function() { openMainTab("files"); }, 400);
}

async function saveAccountGuard(enable) {
  var st = document.getElementById("acc-status");
  if (!currentUser || !currentUser.id) return;
  var q = document.getElementById("acc-guard-q").value.trim();
  var a = document.getElementById("acc-guard-a").value.trim();

  if (enable && (!q || !a)) {
    st.style.color = "#cc0000";
    st.textContent = "Введите вопрос и ответ для включения Fun Guard!";
    return;
  }
  try {
    var patchBody = {
      guard_enabled: enable,
      guard_question: enable ? q : "",
      guard_answer: enable ? a : ""
    };
    var res = await fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id), {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify(patchBody)
    });
    if (!res.ok) throw new Error("Ошибка сохранения Fun Guard");
    currentUser.guard_enabled = enable;
    currentUser.guard_question = patchBody.guard_question;
    currentUser.guard_answer = patchBody.guard_answer;
    localStorage.setItem("funclub_user", JSON.stringify(currentUser));
    applyAuthUI();
    document.getElementById("acc-guard-a").value = "";
    st.style.color = "#008833";
    st.textContent = enable ? "Защита Fun Guard включена!" : "Защита Fun Guard отключена.";
  } catch (e) {
    st.style.color = "#cc0000";
    st.textContent = e.message;
  }
}

async function changeAccountPassword() {
  var newPass = document.getElementById("acc-new-pass").value;
  var st = document.getElementById("acc-status");
  var err = validatePassword(newPass);
  if (err) { st.style.color = "#cc0000"; st.textContent = err; return; }
  if (!currentUser || !currentUser.id) return;

  try {
    var res = await fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id), {
      method: "PATCH",
      headers: apiHeaders,
      body: JSON.stringify({ password: newPass })
    });
    if (!res.ok) throw new Error("Не удалось обновить пароль");
    document.getElementById("acc-new-pass").value = "";
    st.style.color = "#008833";
    st.textContent = "Пароль успешно изменён!";
  } catch (e) {
    st.style.color = "#cc0000";
    st.textContent = e.message;
  }
}

function doLogout() {
  currentUser = null;
  localStorage.removeItem("funclub_user");
  applyAuthUI();
  openMainTab("files");
}

function handleBackKey() {
  if (!document.getElementById("category-view").classList.contains("hidden")) {
    backToBookmarks();
  } else if (!document.getElementById("active-room-view").classList.contains("hidden")) {
    backToRooms();
  } else {
    openMainTab("files");
  }
}

async function loadFiles() {
  var ind = document.getElementById("db-ind");
  try {
    var res = await fetch(SUPABASE_URL + "/rest/v1/files?select=*&order=id.desc", { headers: apiHeaders });
    if (!res.ok) throw new Error("HTTP " + res.status);
    allFiles = await res.json();
    ind.textContent = "ONLINE";
    ind.style.color = "#008833";

    var counts = { GAME: 0, SOUND: 0, THEME: 0, VIDEO: 0, APP: 0 };
    for (var i = 0; i < allFiles.length; i++) {
      var c = allFiles.at(i).category;
      if (counts[c] !== undefined) counts[c]++;
    }
    document.getElementById("cnt-GAME").textContent = counts.GAME;
    document.getElementById("cnt-SOUND").textContent = counts.SOUND;
    document.getElementById("cnt-THEME").textContent = counts.THEME;
    document.getElementById("cnt-VIDEO").textContent = counts.VIDEO;
    document.getElementById("cnt-APP").textContent = counts.APP;

    if (!document.getElementById("category-view").classList.contains("hidden")) {
      renderCategoryFiles();
    }
  } catch (e) {
    ind.textContent = "OFFLINE";
    ind.style.color = "#cc0000";
  }
}

function openCategory(cat, title) {
  currentCategory = cat;
  document.getElementById("bookmarks-menu").classList.add("hidden");
  document.getElementById("category-view").classList.remove("hidden");
  document.getElementById("cat-header-name").textContent = "◀ " + title;
  document.getElementById("screen-title").textContent = title;
  renderCategoryFiles();
}

function backToBookmarks() {
  document.getElementById("category-view").classList.add("hidden");
  document.getElementById("bookmarks-menu").classList.remove("hidden");
  document.getElementById("screen-title").textContent = "Зона обмена";
}

function renderCategoryFiles() {
  var box = document.getElementById("files-list");
  box.innerHTML = "";
  var list = allFiles.filter(function(f) { return f.category === currentCategory; });
  if (!list.length) {
    box.appendChild(el("div", "box-panel", "В этой закладке пока пусто."));
    return;
  }
  for (var i = 0; i < list.length; i++) {
    (function(f) {
      var card = el("div", "file-card");
      card.appendChild(el("div", "file-title", f.title));
      if (f.description) card.appendChild(el("div", "file-desc", f.description));
      card.appendChild(el("div", "file-meta", f.filename + " • " + f.size_kb + " КБ • Скачано: " + f.downloads));

      if (f.filename.toLowerCase().slice(-4) === ".jar") {
        var jadBtn = el("button", "btn-s btn-green", "Установить (.JAD)");
        jadBtn.onclick = function() { downloadJad(f); };
        card.appendChild(jadBtn);
      }
      var dlBtn = el("button", "btn-s btn-blue", "Скачать файл");
      dlBtn.onclick = function() { downloadRealFile(f); };
      card.appendChild(dlBtn);

      box.appendChild(card);
    })(list.at(i));
  }
}
function downloadRealFile(item) {
  fetch(SUPABASE_URL + "/rest/v1/files?id=eq." + item.id, {
    method: "PATCH", headers: apiHeaders,
    body: JSON.stringify({ downloads: (item.downloads || 0) + 1 })
  }).then(function() { loadFiles(); });
  window.open(item.file_url, "_blank");
}

function downloadJad(item) {
  var appName = item.title.replace(/[^\w\s.-]/g, "").trim() || "JavaApp";
  var lines = new Array(
    "MIDlet-1: " + appName + ", , Main",
    "MIDlet-Jar-Size: " + (item.size_kb * 1024),
    "MIDlet-Jar-URL: " + item.file_url,
    "MIDlet-Name: " + appName,
    "MIDlet-Vendor: SamsungFunClub",
    "MIDlet-Version: 1.0",
    "MicroEdition-Configuration: CLDC-1.1",
    "MicroEdition-Profile: MIDP-2.0",
    "MIDlet-Permissions: javax.microedition.io.Connector.file.read, javax.microedition.io.Connector.file.write"
  );
  var a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(new Array(lines.join("\r\n")), { type: "text/vnd.sun.j2me.app-descriptor;charset=utf-8" }));
  a.download = item.filename.replace(/\.jar$/i, ".jad");
  a.click();
}

function enterRoom(roomName) {
  currentRoom = roomName;
  document.getElementById("rooms-menu").classList.add("hidden");
  document.getElementById("active-room-view").classList.remove("hidden");
  document.getElementById("active-room-title").textContent = "◀ " + roomName;
  document.getElementById("screen-title").textContent = roomName;
  loadRoomChat();
}

function joinCustomRoom() {
  var name = document.getElementById("custom-room-input").value.trim();
  if (!name) return;
  enterRoom(name.slice(0, 24));
}

function backToRooms() {
  document.getElementById("active-room-view").classList.add("hidden");
  document.getElementById("rooms-menu").classList.remove("hidden");
  document.getElementById("screen-title").textContent = "Чат-комнаты";
}

function toggleInviteBox() {
  document.getElementById("invite-box").classList.toggle("hidden");
}

async function loadRoomChat() {
  var box = document.getElementById("chat-messages");
  try {
    var url = SUPABASE_URL + "/rest/v1/chat?room=eq." + encodeURIComponent(currentRoom) + "&select=*&order=id.desc&limit=30";
    var res = await fetch(url, { headers: apiHeaders });
    if (!res.ok) throw new Error("HTTP " + res.status);
    var msgs = await res.json();
    box.innerHTML = "";
    if (!msgs.length) {
      box.textContent = "В комнате «" + currentRoom + "» пока тихо. Напиши первым!";
      return;
    }
    for (var i = 0; i < msgs.length; i++) {
      (function(m) {
        var d = new Date(m.created_at);
        var t = isNaN(d) ? "" : d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
        var line = el("div", "chat-line");
        line.appendChild(el("span", "chat-time", "[" + t + "] "));
        var nickSpan = el("span", "chat-nick", m.nick);
        nickSpan.onclick = function() {
          document.getElementById("invite-box").classList.remove("hidden");
          document.getElementById("inv-to-nick").value = m.nick;
        };
        line.appendChild(nickSpan);
        line.appendChild(document.createTextNode(": " + m.msg));
        box.appendChild(line);
      })(msgs.at(i));
    }
  } catch (e) {
    box.textContent = "Ошибка чата: " + e.message;
  }
}

async function sendChat() {
  if (!currentUser) return;
  var msgEl = document.getElementById("chat-msg");
  var msg = msgEl.value.trim();
  if (!msg) return;
  msgEl.value = "";
  try {
    var res = await fetch(SUPABASE_URL + "/rest/v1/chat", {
      method: "POST", headers: apiHeaders,
      body: JSON.stringify({ nick: currentUser.nick, msg: msg.slice(0, 180), room: currentRoom })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    loadRoomChat();
  } catch (e) {
    alert("Ошибка отправки: " + e.message);
  }
}

async function sendInvite() {
  if (!currentUser) return;
  var toNick = document.getElementById("inv-to-nick").value.trim();
  if (!toNick) { alert("Введи ник друга!"); return; }
  try {
    var res = await fetch(SUPABASE_URL + "/rest/v1/invites", {
      method: "POST", headers: apiHeaders,
      body: JSON.stringify({ from_nick: currentUser.nick, to_nick: toNick.slice(0, 16), room_name: currentRoom })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    document.getElementById("inv-to-nick").value = "";
    document.getElementById("invite-box").classList.add("hidden");
    alert("Приглашение для " + toNick + " отправлено!");
    loadInvites();
  } catch (e) {
    alert("Ошибка приглашения: " + e.message);
  }
}

async function loadInvites() {
  var listBox = document.getElementById("notif-list");
  var badge = document.getElementById("notif-cnt");
  try {
    var res = await fetch(SUPABASE_URL + "/rest/v1/invites?select=*&order=id.desc&limit=20", { headers: apiHeaders });
    if (!res.ok) return;
    var invs = await res.json();
    if (invs.length > 0) {
      badge.textContent = invs.length;
      badge.classList.remove("hidden");
    }
    listBox.innerHTML = "";
    if (!invs.length) {
      listBox.appendChild(el("div", "box-panel", "Пока нет новых уведомлений и приглашений."));
      return;
    }
    for (var i = 0; i < invs.length; i++) {
      (function(inv) {
        var card = el("div", "file-card");
        card.appendChild(el("div", "file-title", "📩 Приглашение для: " + inv.to_nick));
        card.appendChild(el("div", "file-desc", "От " + inv.from_nick + " в комнату «" + inv.room_name + "»"));
        if (currentUser) {
          var joinBtn = el("button", "btn-s btn-green", "Войти в комнату");
          joinBtn.onclick = function() {
            openMainTab("chat");
            enterRoom(inv.room_name);
          };
          card.appendChild(joinBtn);
        } else {
          card.appendChild(el("div", "file-meta", "Войдите в аккаунт, чтобы принять приглашение в чат."));
        }
        listBox.appendChild(card);
      })(invs.at(i));
    }
  } catch (e) {}
}

async function uploadFile() {
  if (!currentUser) return;
  var title = document.getElementById("up-title").value.trim();
  var category = document.getElementById("up-cat").value;
  var description = document.getElementById("up-desc").value.trim();
  var fileInput = document.getElementById("up-file");
  var pass = document.getElementById("up-pass").value;
  var st = document.getElementById("up-status");
  var btn = document.getElementById("up-btn");

  if (pass !== ADMIN_PASS) { st.style.color = "#cc0000"; st.textContent = "Неверный пароль (нужен 2222)!"; return; }
  if (!fileInput.files.length) { st.style.color = "#cc0000"; st.textContent = "Выбери файл!"; return; }

  var file = fileInput.files.item(0);
  var safeName = Date.now() + "_" + file.name.replace(/[^A-Za-z0-9._-]/g, "_");
  var sizeKb = Math.max(1, Math.round(file.size / 1024));

  btn.disabled = true;
  st.style.color = "#0c4da2";
  st.textContent = "Загружаем в зону обмена...";

  try {
    var upRes = await fetch(SUPABASE_URL + "/storage/v1/object/funclub_files/" + safeName, {
      method: "POST",
      headers: { "apikey": SUPABASE_KEY, "Content-Type": file.type || "application/octet-stream" },
      body: file
    });
    if (!upRes.ok) throw new Error("Storage HTTP " + upRes.status);

    var publicUrl = SUPABASE_URL + "/storage/v1/object/public/funclub_files/" + safeName;
    var dbRes = await fetch(SUPABASE_URL + "/rest/v1/files", {
      method: "POST", headers: apiHeaders,
      body: JSON.stringify({
        title: title || file.name, category: category, description: description,
        filename: file.name, file_url: publicUrl, size_kb: sizeKb, downloads: 0
      })
    });
    if (!dbRes.ok) throw new Error("DB HTTP " + dbRes.status);

    st.style.color = "#008833";
    st.textContent = "Файл добавлен в зону обмена!";
    document.getElementById("up-title").value = "";
    document.getElementById("up-desc").value = "";
    fileInput.value = "";
    setTimeout(function() { openMainTab("files"); }, 700);
  } catch (e) {
    st.style.color = "#cc0000";
    st.textContent = "Ошибка: " + e.message;
  } finally {
    btn.disabled = false;
  }
}

setInterval(function() {
  if (!document.getElementById("sec-chat").classList.contains("hidden") &&
      !document.getElementById("active-room-view").classList.contains("hidden")) {
    loadRoomChat();
  }
  loadInvites();
}, 10000);

loadSession();
loadFiles();
loadInvites();
