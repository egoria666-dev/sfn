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
  var tabs = new Array("files", "studio", "chat", "upload", "notif", "auth", "account");
  for (var i = 0; i < tabs.length; i++) {
    var t = tabs.at(i);
    document.getElementById("sec-" + t).classList.toggle("hidden", t !== tab);
    document.getElementById("m-tab-" + t).classList.toggle("active", t === tab);
  }
  var titles = {
    files: "Зона обмена",
    studio: "MIDI-Студия",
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
      throw new Error("Неверный пароль!");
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
a.download = item.filename.replace(/.jar$/i, ".jad");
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
var safeName = Date.now() + "" + file.name.replace(/[^A-Za-z0-9.-]/g, "_");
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
/* === ИНТЕГРИРОВАННАЯ MIDI-СТУДИЯ ДЛЯ FUN CLUB === */
var fcStudioTracks = new Array(
{ ch: 0, prog: 80, vol: 120, notes: "e5,b4,c5,d5,c5,b4,a4,4a4,c5,e5,d5,c5,b4,c5,d5,e5,c5,a4,4a4" },
{ ch: 2, prog: 0, vol: 90, notes: "4a4,4e4,4a4,4e4,4f4,4c4,4g4,4d4,4a4,4e4" },
{ ch: 1, prog: 38, vol: 110, notes: "4a3,4a3,4e3,4e3,4f3,4f3,4g3,4g3,4a3,4a3" },
{ ch: 9, prog: 0, vol: 120, notes: "c4,f4,d4,f4,c4,f4,d4,f4,c4,f4,d4,f4,c4,f4,d4,a4" }
);
var fcCurTr = 0;
var fcDur = "8";
var fcOct = "5";
var fcSharp = false;
var fcDot = false;
var fcAudioCtx = null;
function fcSelectStudioTrack(idx) {
fcSaveStudioNotes();
fcCurTr = idx;
for (var i = 0; i < 4; i++) {
var btn = document.getElementById("fc-st-t" + i);
if (btn) btn.className = (i === idx) ? "btn-s btn-blue" : "btn-s";
}
var tr = fcStudioTracks.at(idx);
document.getElementById("fc-st-notes").value = tr.notes;
document.getElementById("fc-st-vol").value = String(tr.vol);
var instRow = document.getElementById("fc-st-inst-row");
var kpMel = document.getElementById("fc-st-kp-mel");
var kpDr = document.getElementById("fc-st-kp-dr");
if (tr.ch === 9) {
instRow.classList.add("hidden");
kpMel.classList.add("hidden");
kpDr.classList.remove("hidden");
} else {
instRow.classList.remove("hidden");
document.getElementById("fc-st-prog").value = String(tr.prog);
kpMel.classList.remove("hidden");
kpDr.classList.add("hidden");
}
}
function fcSaveStudioMeta() {
var tr = fcStudioTracks.at(fcCurTr);
if (tr.ch !== 9) tr.prog = parseInt(document.getElementById("fc-st-prog").value, 10) || 0;
tr.vol = parseInt(document.getElementById("fc-st-vol").value, 10);
if (isNaN(tr.vol)) tr.vol = 110;
}
function fcSaveStudioNotes() {
var elBox = document.getElementById("fc-st-notes");
if (elBox) fcStudioTracks.at(fcCurTr).notes = elBox.value;
}
function fcSetStDur(d) {
fcDur = d;
var list = new Array("1", "2", "4", "8", "16");
for (var i = 0; i < list.length; i++) {
var b = document.getElementById("fc-d-" + list.at(i));
if (b) b.style.background = (list.at(i) === d) ? "#ffcc00" : "";
}
}
function fcSetStOct(o) {
fcOct = o;
var list = new Array("3", "4", "5", "6");
for (var i = 0; i < list.length; i++) {
var b = document.getElementById("fc-o-" + list.at(i));
if (b) b.style.background = (list.at(i) === o) ? "#ffcc00" : "";
}
}
function fcToggleStSharp() {
fcSharp = !fcSharp;
document.getElementById("fc-st-sharp").style.background = fcSharp ? "#ffcc00" : "";
}
function fcToggleStDot() {
fcDot = !fcDot;
document.getElementById("fc-st-dot").style.background = fcDot ? "#ffcc00" : "";
}
function fcAddStNote(nChar) {
var box = document.getElementById("fc-st-notes");
var val = box.value.trim();
var tok = fcDur + nChar;
if (nChar !== "p" && fcStudioTracks.at(fcCurTr).ch !== 9 && fcSharp && nChar !== "e" && nChar !== "b") {
tok += "#";
}
if (fcDot) tok += ".";
if (nChar !== "p") {
tok += (fcStudioTracks.at(fcCurTr).ch === 9) ? "4" : fcOct;
}
box.value = val ? (val + "," + tok) : tok;
fcSaveStudioNotes();
}
function fcDelStNote() {
var box = document.getElementById("fc-st-notes");
var val = box.value.trim();
var lastComma = val.lastIndexOf(",");
box.value = (lastComma === -1) ? "" : val.substring(0, lastComma);
fcSaveStudioNotes();
}
function fcParseRtttl(notesStr, ch, vol, isDrum) {
var events = new Array();
var parts = String(notesStr || "").split(",");
var noteMap = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11, h: 11 };
var drumMap = { c: 36, d: 38, e: 46, f: 42, g: 45, a: 49, b: 49, h: 49 };
var cursor = 0;
for (var i = 0; i < parts.length; i++) {
var s = parts.at(i).trim().toLowerCase();
if (!s) continue;
var pos = 0;
var dStr = "";
while (pos < s.length && s.charAt(pos) >= "0"
&& s.charAt(pos) <= "9") { dStr += s.charAt(pos); pos++; }
var dVal = dStr ? parseInt(dStr, 10) : 8;
if (!dVal || dVal <= 0) dVal = 8;
if (pos >= s.length) continue;
var nChar = s.charAt(pos);
if ("abcdefhp".indexOf(nChar) === -1) continue;
pos++;
var acc = "";
if (pos < s.length && (s.charAt(pos) === "#" || s.charAt(pos) === "b")) { acc = s.charAt(pos); pos++; }
var dot = false;
if (pos < s.length && s.charAt(pos) === ".") { dot = true; pos++; }
var oStr = "";
while (pos < s.length && s.charAt(pos) >= "0" && s.charAt(pos) <= "9") { oStr += s.charAt(pos); pos++; }
if (pos < s.length && s.charAt(pos) === ".") dot = true;
var oVal = oStr ? parseInt(oStr, 10) : 5;
var beats = (4 / dVal) * (dot ? 1.5 : 1);
if (nChar !== "p") {
var midi = isDrum ? (drumMap[nChar] || 36) : Math.max(24, Math.min(108, (oVal + 1) * 12 + noteMap[nChar] + (acc === "#" ? 1 : (acc === "b" ? -1 : 0))));
events.push({ t: cursor, d: beats * 0.9, midi: midi, ch: ch, vel: vol });
}
cursor += beats;
}
return events;
}
function fcBuildMidiBytes() {
fcSaveStudioNotes();
fcSaveStudioMeta();
var bpm = parseInt(document.getElementById("fc-st-bpm").value, 10) || 125;
var maxVoices = parseInt(document.getElementById("fc-st-poly").value, 10) || 16;
var raw = new Array();
for (var t = 0; t < fcStudioTracks.length; t++) {
var tr = fcStudioTracks.at(t);
if (tr.vol <= 0) continue;
var evs = fcParseRtttl(tr.notes, tr.ch, tr.vol, tr.ch === 9);
for (var k = 0; k < evs.length; k++) { evs.at(k).prio = t; raw.push(evs.at(k)); }
}
if (!raw.length) return null;
raw.sort(function(a, b) {
if (Math.abs(a.t - b.t) > 0.001) return a.t - b.t;
return a.prio - b.prio;
});
var filtered = new Array();
for (var i = 0; i < raw.length; i++) {
var cur = raw.at(i);
var act = 0;
for (var p = 0; p < filtered.length; p++) {
if (filtered.at(p).t <= cur.t + 0.001 && (filtered.at(p).t + filtered.at(p).d) > cur.t + 0.02) act++;
}
if (act < maxVoices) filtered.push(cur);
}
var tpq = 120;
var tempoMicros = Math.round(60000000 / bpm);
function pushVarLen(arr, val) {
val = Math.max(0, Math.floor(val));
var tmp = new Array();
tmp.push(val & 0x7F);
val = val >> 7;
while (val > 0) { tmp.push((val & 0x7F) | 0x80); val = val >> 7; }
for (var x = tmp.length - 1; x >= 0; x--) arr.push(tmp.at(x));
}
function pushStr(arr, s) { for (var x = 0; x < s.length; x++) arr.push(s.charCodeAt(x) & 0xFF); }
function pushU32(arr, v) { arr.push((v >>> 24) & 0xFF, (v >>> 16) & 0xFF, (v >>> 8) & 0xFF, v & 0xFF); }
function pushU16(arr, v) { arr.push((v >>> 8) & 0xFF, v & 0xFF); }
var midiEvs = new Array();
midiEvs.push({ tick: 0, order: 0, bytes: new Array(0xFF, 0x51, 0x03, (tempoMicros >>> 16) & 0xFF, (tempoMicros >>> 8) & 0xFF, tempoMicros & 0xFF) });
for (var j = 0; j < fcStudioTracks.length; j++) {
var wtr = fcStudioTracks.at(j);
if (wtr.vol <= 0) continue;
var ch = wtr.ch & 0x0F;
midiEvs.push({ tick: 0, order: 1, bytes: new Array(0xB0 | ch, 0x07, wtr.vol & 0x7F) });
if (ch !== 9) midiEvs.push({ tick: 0, order: 1, bytes: new Array(0xC0 | ch, wtr.prog & 0x7F) });
}
for (var n = 0; n < filtered.length; n++) {
var item = filtered.at(n);
var c = item.ch & 0x0F;
var stTick = Math.max(0, Math.round(item.t * tpq));
var endTick = stTick + Math.max(10, Math.round(item.d * tpq));
midiEvs.push({ tick: stTick, order: 3, bytes: new Array(0x90 | c, item.midi & 0x7F, item.vel & 0x7F) });
midiEvs.push({ tick: endTick, order: 2, bytes: new Array(0x90 | c, item.midi & 0x7F, 0x00) });
}
midiEvs.sort(function(a, b) {
if (a.tick !== b.tick) return a.tick - b.tick;
return a.order - b.order;
});
var trackBytes = new Array();
var lastTick = 0;
for (var e = 0; e < midiEvs.length; e++) {
var ev = midiEvs.at(e);
var delta = Math.max(0, ev.tick - lastTick);
lastTick = ev.tick;
pushVarLen(trackBytes, delta);
for (var b = 0; b < ev.bytes.length; b++) trackBytes.push(ev.bytes.at(b));
}
trackBytes.push(0x00, 0xFF, 0x2F, 0x00);
var full = new Array();
pushStr(full, "MThd"); pushU32(full, 6); pushU16(full, 0); pushU16(full, 1); pushU16(full, tpq);
pushStr(full, "MTrk"); pushU32(full, trackBytes.length);
for (var z = 0; z < trackBytes.length; z++) full.push(trackBytes.at(z));
return { bytes: new Uint8Array(full), events: filtered, bpm: bpm, voices: maxVoices };
}
function fcPlayStudio() {
fcStopStudio();
var res = fcBuildMidiBytes();
var st = document.getElementById("fc-st-status");
if (!res) { st.style.color = "#cc0000"; st.textContent = "Нет нот для игры!"; return; }
try {
var AudioCtx = window.AudioContext || window.webkitAudioContext;
if (!AudioCtx) { st.textContent = "Звук не поддерживается в этом браузере (нажми Скачать .MID)."; return; }
fcAudioCtx = new AudioCtx();
var secPerBeat = 60 / res.bpm;
var now = fcAudioCtx.currentTime + 0.05;
for (var i = 0; i < res.events.length; i++) {
var n = res.events.at(i);
if (n.ch === 9) continue;
var sTime = now + n.t * secPerBeat;
var dur = Math.max(0.05, n.d * secPerBeat);
var osc = fcAudioCtx.createOscillator();
var gain = fcAudioCtx.createGain();
osc.type = (res.voices === 4 || n.ch === 0) ? "square" : "triangle";
osc.frequency.setValueAtTime(440 * Math.pow(2, (n.midi - 69) / 12), sTime);
var vol = (n.vel / 127) * 0.12;
gain.gain.setValueAtTime(0.001, sTime);
gain.gain.linearRampToValueAtTime(vol, sTime + 0.01);
gain.gain.exponentialRampToValueAtTime(0.001, sTime + dur);
osc.connect(gain); gain.connect(fcAudioCtx.destination);
osc.start(sTime); osc.stop(sTime + dur + 0.03);
}
st.style.color = "#008833";
st.textContent = "▶ Играет (" + res.voices + " голосов)...";
} catch (e) {
st.textContent = "Скачайте .MID для прослушки.";
}
}
function fcStopStudio() {
if (fcAudioCtx) { try { fcAudioCtx.close(); } catch (e) {} fcAudioCtx = null; }
}
function fcDownloadMidiLocal() {
var res = fcBuildMidiBytes();
var st = document.getElementById("fc-st-status");
if (!res) { st.style.color = "#cc0000"; st.textContent = "Сначала добавьте ноты!"; return; }
var title = (document.getElementById("fc-st-title").value.trim() || "FunClub_Track").replace(/[^A-Za-z0-9_-]+/g, "");
var fname = title + "" + res.voices + "p.mid";
var blob = new Blob([res.bytes], { type: "audio/midi" });
var a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = fname;
a.click();
st.style.color = "#008833";
st.textContent = "💾 Файл " + fname + " скачан!";
}
async function fcPublishMidiToCloud() {
var res = fcBuildMidiBytes();
var st = document.getElementById("fc-st-status");
if (!res) { st.style.color = "#cc0000"; st.textContent = "Сначала напишите мелодию!"; return; }
var rawTitle = document.getElementById("fc-st-title").value.trim() || "Авторский рингтон";
var safeName = Date.now() + "" + rawTitle.replace(/[^A-Za-z0-9-]+/g, "") + "" + res.voices + "p.mid";
var author = (currentUser && currentUser.nick) ? currentUser.nick : "Музыкант Fun Club";
st.style.color = "#0c4da2";
st.textContent = "⏳ Публикуем трек в «МР3 и звуки»...";
try {
var blob = new Blob([res.bytes], { type: "audio/midi" });
var upRes = await fetch(SUPABASE_URL + "/storage/v1/object/funclub_files/" + safeName, {
method: "POST",
headers: { "apikey": SUPABASE_KEY, "Content-Type": "audio/midi" },
body: blob
});
if (!upRes.ok) throw new Error("Storage HTTP " + upRes.status);
var publicUrl = SUPABASE_URL + "/storage/v1/object/public/funclub_files/" + safeName;
var dbRes = await fetch(SUPABASE_URL + "/rest/v1/files", {
method: "POST",
headers: apiHeaders,
body: JSON.stringify({
title: rawTitle + " (" + res.voices + " гол.)",
category: "SOUND",
description: "Создано в MIDI-Студии Fun Club. Автор: " + author + " • Темп: " + res.bpm + " BPM",
filename: safeName,
file_url: publicUrl,
size_kb: Math.max(1, Math.round(res.bytes.length / 1024)),
downloads: 0
})
});
if (!dbRes.ok) throw new Error("DB HTTP " + dbRes.status);
st.style.color = "#008833";
st.textContent = "✅ Опубликовано в разделе «МР3 и звуки»!";
loadFiles();
} catch (e) {
st.style.color = "#cc0000";
st.textContent = "Ошибка публикации: " + e.message;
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
