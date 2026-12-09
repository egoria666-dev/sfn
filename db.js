var p1 = "https://";
var p2 = "rewudcourfxpwkxpqdhw";
var p3 = ".supabase.co";
var SUPABASE_URL = p1 + p2 + p3;
var SUPABASE_KEY = "sb_publishable_nCG5Ta6J74-M_yoUe4sMcw_2wNsoHVz";
var ADMIN_PASS = "2222";

var currentUser = null;
var pendingGuardUser = null;
var currentRoom = "Общий зал";

function getArrItem(arr, idx) {
  if (!arr || idx < 0 || idx >= arr.length) return null;
  return arr.slice(idx, idx + 1).pop();
}

function xhrApi(method, path, bodyObj, cb) {
  var xhr = null;
  if (window.XMLHttpRequest) {
    xhr = new XMLHttpRequest();
  } else {
    try { xhr = new ActiveXObject("Microsoft.XMLHTTP"); } catch (e) {}
  }
  if (!xhr) {
    if (cb) cb("Нет XHR", null);
    return;
  }
  xhr.open(method, SUPABASE_URL + path, true);
  xhr.setRequestHeader("apikey", SUPABASE_KEY);
  xhr.setRequestHeader("Content-Type", "application/json");
  xhr.onreadystatechange = function() {
    if (xhr.readyState === 4) {
      if (xhr.status >= 200 && xhr.status < 300) {
        var parsed = null;
        try { parsed = xhr.responseText ? JSON.parse(xhr.responseText) : new Array(); } catch (e) {}
        if (cb) cb(null, parsed);
      } else {
        if (cb) cb("HTTP " + xhr.status, null);
      }
    }
  };
  xhr.send(bodyObj ? JSON.stringify(bodyObj) : null);
}

function makeUUID() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function(c) {
    var r = Math.random() * 16 | 0;
    var v = c === "x" ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function updateClock() {
  var now = new Date();
  var h = now.getHours();
  var m = now.getMinutes();
  var elClock = document.getElementById("clock-txt");
  if (elClock) elClock.innerHTML = (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
}
setInterval(updateClock, 15000);
updateClock();

/* === СОХРАНЕНИЕ СЕССИИ (LOCALSTORAGE + COOKIES + URL ?u=) === */
function setCookie(name, val, days) {
  var d = new Date();
  d.setTime(d.getTime() + (days * 24 * 60 * 60 * 1000));
  document.cookie = name + "=" + encodeURIComponent(val) + ";expires=" + d.toUTCString() + ";path=/";
}

function getCookie(name) {
  var prefix = name + "=";
  var parts = document.cookie.split(";");
  for (var i = 0; i < parts.length; i++) {
    var item = getArrItem(parts, i);
    var c = String(item || "").replace(/^\s+|\s+$/g, "");
    if (c.indexOf(prefix) === 0) {
      return decodeURIComponent(c.substring(prefix.length));
    }
  }
  return "";
}

function saveSession() {
  var jsonStr = currentUser ? JSON.stringify(currentUser) : "";
  try {
    if (window.localStorage) {
      if (jsonStr) localStorage.setItem("funclub_user", jsonStr);
      else localStorage.removeItem("funclub_user");
    }
  } catch (e) {}
  setCookie("funclub_user", jsonStr, currentUser ? 30 : -1);
}

function attachUserToLinks() {
  if (!currentUser || !currentUser.nick) return;
  var links = document.getElementsByTagName("a");
  var tag = "u=" + encodeURIComponent(currentUser.nick);
  for (var i = 0; i < links.length; i++) {
    var linkEl = links.item(i);
    if (!linkEl) continue;
    var href = linkEl.getAttribute("href");
    if (!href || href.indexOf(".html") === -1 || href.indexOf("http") === 0) continue;
    if (href.indexOf("u=") === -1) {
      linkEl.setAttribute("href", href + (href.indexOf("?") === -1 ? "?" : "&") + tag);
    }
  }
}

function loadSession() {
  var raw = "";
  try {
    if (window.localStorage) raw = localStorage.getItem("funclub_user") || "";
  } catch (e) {}
  if (!raw) raw = getCookie("funclub_user");

  if (raw) {
    try { currentUser = JSON.parse(raw); } catch (e) {}
  }

  var search = window.location.search || "";
  var m = search.match(/[?&]u=([^&]+)/);
  var urlNickParam = getArrItem(m, 1);
  if ((!currentUser || !currentUser.nick) && urlNickParam) {
    var urlNick = decodeURIComponent(urlNickParam);
    currentUser = { nick: urlNick, email: "", guard_enabled: false };
    xhrApi("GET", "/rest/v1/profiles?username=eq." + encodeURIComponent(urlNick) + "&select=*", null, function(err, rows) {
      if (!err && rows && rows.length) {
        var r = rows.shift();
        currentUser = {
          id: r.id,
          nick: r.username,
          email: r.email,
          guard_enabled: Boolean(r.guard_enabled),
          guard_question: r.guard_question || "",
          guard_answer: r.guard_answer || ""
        };
        saveSession();
        applyAuthUI();
      }
    });
  }

  applyAuthUI();
  attachUserToLinks();
}

function applyAuthUI() {
  var isLogged = Boolean(currentUser && currentUser.nick);
  var badge = document.getElementById("user-badge");
  if (badge) badge.innerHTML = isLogged ? escHtml(currentUser.nick) : "Гость";

  var tabChat = document.getElementById("m-tab-chat");
  var tabUp = document.getElementById("m-tab-upload");
  var tabAcc = document.getElementById("m-tab-account");
  var tabAuth = document.getElementById("m-tab-auth");

  if (tabChat) tabChat.style.display = isLogged ? "inline-block" : "none";
  if (tabUp) tabUp.style.display = isLogged ? "inline-block" : "none";
  if (tabAcc) tabAcc.style.display = isLogged ? "inline-block" : "none";
  if (tabAuth) tabAuth.style.display = isLogged ? "none" : "inline-block";

  var skLeft = document.getElementById("sk-left");
  if (skLeft) {
    skLeft.innerHTML = isLogged ? "Аккаунт" : "Вход";
    skLeft.href = isLogged ? ("account.html?u=" + encodeURIComponent(currentUser.nick)) : "login.html";
  }

  if (isLogged) {
    var nickEl = document.getElementById("chat-my-nick");
    if (nickEl) nickEl.innerHTML = escHtml(currentUser.nick);

    var accNick = document.getElementById("acc-nick-val");
    if (accNick) {
      accNick.innerHTML = escHtml(currentUser.nick);
      document.getElementById("acc-email-val").innerHTML = escHtml(currentUser.email || "Загрузка...");
      var gs = document.getElementById("acc-guard-state");
      gs.innerHTML = currentUser.guard_enabled ? "ВКЛЮЧЕНА" : "Выключена";
      gs.style.color = currentUser.guard_enabled ? "#008833" : "#cc0000";
      document.getElementById("acc-guard-q").value = currentUser.guard_question || "";
    }
  }
  attachUserToLinks();
}

/* === ЗАГРУЗКА СЧЁТЧИКОВ И ФАЙЛОВ КАТЕГОРИИ === */
function initFilesPage() {
  var ind = document.getElementById("db-ind");
  var listBox = document.getElementById("files-list");
  var pageCat = document.body.getAttribute("data-category");

  xhrApi("GET", "/rest/v1/files?select=*&order=id.desc", null, function(err, data) {
    if (err || !data) {
      if (ind) { ind.innerHTML = "OFFLINE"; ind.style.color = "#cc0000"; }
      if (listBox) listBox.innerHTML = '<div class="box-panel">Ошибка подключения к БД.</div>';
      return;
    }
    if (ind) { ind.innerHTML = "ONLINE"; ind.style.color = "#008833"; }

    var counts = { GAME: 0, SOUND: 0, THEME: 0, VIDEO: 0, APP: 0 };
    for (var i = 0; i < data.length; i++) {
      var item = getArrItem(data, i);
      if (item && counts[item.category] !== undefined) counts[item.category]++;
    }
    if (document.getElementById("cnt-GAME")) document.getElementById("cnt-GAME").innerHTML = counts.GAME;
    if (document.getElementById("cnt-SOUND")) document.getElementById("cnt-SOUND").innerHTML = counts.SOUND;
    if (document.getElementById("cnt-THEME")) document.getElementById("cnt-THEME").innerHTML = counts.THEME;
    if (document.getElementById("cnt-VIDEO")) document.getElementById("cnt-VIDEO").innerHTML = counts.VIDEO;
    if (document.getElementById("cnt-APP")) document.getElementById("cnt-APP").innerHTML = counts.APP;

    if (listBox && pageCat) {
      listBox.innerHTML = "";
      var cnt = 0;
      for (var j = 0; j < data.length; j++) {
        var f = getArrItem(data, j);
        if (!f || f.category !== pageCat) continue;
        cnt++;
        var card = document.createElement("div");
        card.className = "file-card";
        var h = "<div class='file-title'>" + escHtml(f.title) + "</div>";
        if (f.description) h += "<div class='file-desc'>" + escHtml(f.description) + "</div>";
        h += "<div class='file-meta'>" + escHtml(f.filename) + " • " + f.size_kb + " КБ • Скачано: " + (f.downloads || 0) + "</div>";
        if (f.filename && f.filename.toLowerCase().indexOf(".jar") !== -1) {
          var jadName = f.filename.replace(/\.jar$/i, ".jad");
          h += "<a class='btn-s btn-green' href='" + makeJadUri(f) + "' download='" + escHtml(jadName) + "'>Уст. (.JAD)</a> ";
        }
        h += "<a class='btn-s btn-blue' href='" + f.file_url + "' target='_blank' onclick='incDownload(" + f.id + "," + (f.downloads || 0) + ")'>Скачать</a>";
        card.innerHTML = h;
        listBox.appendChild(card);
      }
      if (!cnt) {
        listBox.innerHTML = '<div class="box-panel">В этой категории пока пусто.</div>';
      }
    }
  });
}

function makeJadUri(item) {
  var appName = String(item.title || "JavaApp").replace(/[^\w\s.-]/g, "").replace(/^\s+|\s+$/g, "") || "JavaApp";
  var txt = "MIDlet-1: " + appName + ", , Main\r\n" +
            "MIDlet-Jar-Size: " + (item.size_kb * 1024) + "\r\n" +
            "MIDlet-Jar-URL: " + item.file_url + "\r\n" +
            "MIDlet-Name: " + appName + "\r\n" +
            "MIDlet-Vendor: SamsungFunClub\r\n" +
            "MIDlet-Version: 1.0\r\n" +
            "MicroEdition-Configuration: CLDC-1.1\r\n" +
            "MicroEdition-Profile: MIDP-2.0\r\n" +
            "MIDlet-Permissions: javax.microedition.io.Connector.file.read, javax.microedition.io.Connector.file.write\r\n";
  return "data:text/vnd.sun.j2me.app-descriptor;charset=utf-8," + encodeURIComponent(txt);
}

function incDownload(id, cur) {
  xhrApi("PATCH", "/rest/v1/files?id=eq." + id, { downloads: cur + 1 }, function() {});
}

/* === ВХОД, РЕГИСТРАЦИЯ И FUN GUARD === */
function toggleRegGuard() {
  var chk = document.getElementById("reg-guard-chk");
var box = document.getElementById("reg-guard-fields");
if (chk && box) box.style.display = chk.checked ? "block" : "none";
}
function validatePassword(pass) {
if (pass.length < 8) return "Пароль должен быть не короче 8 символов!";
if (!/^[A-Za-z0-9]+$/.test(pass)) return "Только латинские буквы и цифры!";
return "";
}
function doRegister() {
var nick = document.getElementById("reg-nick").value.replace(/^\s+|\s+$/g, "");
var email = document.getElementById("reg-email").value.replace(/^\s+|\s+$/g, "").toLowerCase();
var pass = document.getElementById("reg-pass").value;
var guardEnabled = document.getElementById("reg-guard-chk").checked;
var guardQ = document.getElementById("reg-guard-q").value.replace(/^\s+|\s+$/g, "");
var guardA = document.getElementById("reg-guard-a").value.replace(/^\s+|\s+$/g, "");
var st = document.getElementById("reg-status");
if (nick.length < 3) { st.style.color = "#cc0000"; st.innerHTML = "Ник короче 3 символов!"; return; }
if (!email || email.indexOf("@") === -1) { st.style.color = "#cc0000"; st.innerHTML = "Некорректный Email!"; return; }
var passErr = validatePassword(pass);
if (passErr) { st.style.color = "#cc0000"; st.innerHTML = passErr; return; }
if (guardEnabled && (!guardQ || !guardA)) {
st.style.color = "#cc0000"; st.innerHTML = "Заполните вопрос и ответ Fun Guard!"; return;
}
st.style.color = "#0c4da2"; st.innerHTML = "Проверка...";
xhrApi("GET", "/rest/v1/profiles?email=eq." + encodeURIComponent(email) + "&select=id", null, function(e1, emails) {
if (emails && emails.length > 0) { st.style.color = "#cc0000"; st.innerHTML = "Эта почта уже занята!"; return; }
xhrApi("GET", "/rest/v1/profiles?username=eq." + encodeURIComponent(nick) + "&select=id", null, function(e2, nicks) {
if (nicks && nicks.length > 0) { st.style.color = "#cc0000"; st.innerHTML = "Этот ник уже занят!"; return; }
var uid = makeUUID();
var payload = {
id: uid, username: nick, email: email, password: pass,
guard_enabled: guardEnabled,
guard_question: guardEnabled ? guardQ : "",
guard_answer: guardEnabled ? guardA : ""
};
xhrApi("POST", "/rest/v1/profiles", payload, function(e3) {
if (e3) { st.style.color = "#cc0000"; st.innerHTML = "Ошибка БД: " + e3; return; }
currentUser = { id: uid, nick: nick, email: email, guard_enabled: guardEnabled, guard_question: payload.guard_question, guard_answer: payload.guard_answer };
saveSession();
st.style.color = "#008833"; st.innerHTML = "Успешно! Переход в клуб...";
setTimeout(function() { window.location.href = "index.html?u=" + encodeURIComponent(nick); }, 600);
});
});
});
}
function doLogin() {
var nick = document.getElementById("login-nick").value.replace(/^\s+|\s+$/g, "");
var pass = document.getElementById("login-pass").value;
var st = document.getElementById("login-status");
if (!nick || !pass) { st.style.color = "#cc0000"; st.innerHTML = "Введите логин и пароль!"; return; }
st.style.color = "#0c4da2"; st.innerHTML = "Проверка...";
xhrApi("GET", "/rest/v1/profiles?username=eq." + encodeURIComponent(nick) + "&select=*", null, function(err, profs) {
if (err || !profs || !profs.length) { st.style.color = "#cc0000"; st.innerHTML = "Ник не найден!"; return; }
var row = profs.shift();
if (row.password !== pass) { st.style.color = "#cc0000"; st.innerHTML = "Неверный пароль!"; return; }
if (row.guard_enabled && row.guard_question) {
pendingGuardUser = row;
document.getElementById("login-step-1").style.display = "none";
document.getElementById("login-guard-step").style.display = "block";
document.getElementById("login-guard-q").innerHTML = escHtml(row.guard_question);
st.innerHTML = "";
return;
}
finishLoginSuccess(row);
});
}
function verifyFunGuardLogin() {
if (!pendingGuardUser) return;
var ans = document.getElementById("login-guard-a").value.replace(/^\s+|\s+$/g, "").toLowerCase();
var real = String(pendingGuardUser.guard_answer || "").replace(/^\s+|\s+$/g, "").toLowerCase();
if (ans !== real) {
document.getElementById("login-status").style.color = "#cc0000";
document.getElementById("login-status").innerHTML = "Неверный ответ!";
return;
}
finishLoginSuccess(pendingGuardUser);
}
function cancelFunGuardLogin() {
pendingGuardUser = null;
document.getElementById("login-guard-step").style.display = "none";
document.getElementById("login-step-1").style.display = "block";
document.getElementById("login-status").innerHTML = "";
}
function finishLoginSuccess(row) {
currentUser = {
id: row.id, nick: row.username, email: row.email,
guard_enabled: Boolean(row.guard_enabled),
guard_question: row.guard_question || "",
guard_answer: row.guard_answer || ""
};
saveSession();
document.getElementById("login-status").style.color = "#008833";
document.getElementById("login-status").innerHTML = "Вход выполнен! Переходим...";
setTimeout(function() { window.location.href = "index.html?u=" + encodeURIComponent(row.username); }, 400);
}
function saveAccountGuard(enable) {
var st = document.getElementById("acc-status");
if (!currentUser || !currentUser.id) return;
var q = document.getElementById("acc-guard-q").value.replace(/^\s+|\s+$/g, "");
var a = document.getElementById("acc-guard-a").value.replace(/^\s+|\s+$/g, "");
if (enable && (!q || !a)) { st.style.color = "#cc0000"; st.innerHTML = "Заполните вопрос и ответ!"; return; }
var body = { guard_enabled: enable, guard_question: enable ? q : "", guard_answer: enable ? a : "" };
xhrApi("PATCH", "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id), body, function(err) {
if (err) { st.style.color = "#cc0000"; st.innerHTML = "Ошибка: " + err; return; }
currentUser.guard_enabled = enable;
currentUser.guard_question = body.guard_question;
currentUser.guard_answer = body.guard_answer;
saveSession();
applyAuthUI();
st.style.color = "#008833";
st.innerHTML = enable ? "Fun Guard включён!" : "Fun Guard отключён.";
});
}
function changeAccountPassword() {
var np = document.getElementById("acc-new-pass").value;
var st = document.getElementById("acc-status");
var err = validatePassword(np);
if (err) { st.style.color = "#cc0000"; st.innerHTML = err; return; }
if (!currentUser || !currentUser.id) return;
xhrApi("PATCH", "/rest/v1/profiles?id=eq." + encodeURIComponent(currentUser.id), { password: np }, function(e) {
if (e) { st.style.color = "#cc0000"; st.innerHTML = "Ошибка: " + e; return; }
document.getElementById("acc-new-pass").value = "";
st.style.color = "#008833"; st.innerHTML = "Пароль успешно изменён!";
});
}
function doLogout() {
currentUser = null;
saveSession();
window.location.href = "index.html";
}
/* === ЧАТ, УВЕДОМЛЕНИЯ И ЗАГРУЗКА ФАЙЛОВ === */
function enterRoom(roomName) {
currentRoom = roomName;
document.getElementById("rooms-menu").style.display = "none";
document.getElementById("active-room-view").style.display = "block";
document.getElementById("active-room-title").innerHTML = "< Комната: " + escHtml(roomName);
loadRoomChat();
}
function joinCustomRoom() {
var n = document.getElementById("custom-room-input").value.replace(/^\s+|\s+$/g, "");
if (n) enterRoom(n.substring(0, 24));
}
function backToRooms() {
document.getElementById("active-room-view").style.display = "none";
document.getElementById("rooms-menu").style.display = "block";
}
function toggleInviteBox() {
var b = document.getElementById("invite-box");
b.style.display = (b.style.display === "block") ? "none" : "block";
}
function loadRoomChat() {
var box = document.getElementById("chat-messages");
if (!box) return;
xhrApi("GET", "/rest/v1/chat?room=eq." + encodeURIComponent(currentRoom) + "&select=*&order=id.desc&limit=25", null, function(err, msgs) {
if (err || !msgs) { box.innerHTML = "Ошибка чата."; return; }
if (!msgs.length) { box.innerHTML = "В комнате пока тихо."; return; }
box.innerHTML = "";
for (var i = 0; i < msgs.length; i++) {
var m = getArrItem(msgs, i);
if (!m) continue;
var line = document.createElement("div");
line.className = "chat-line";
line.innerHTML = "" + escHtml(m.nick) + ": " + escHtml(m.msg);
box.appendChild(line);
}
});
}
function sendChat() {
if (!currentUser) { alert("Сначала войдите в аккаунт!"); return; }
var inp = document.getElementById("chat-msg");
var msg = inp.value.replace(/^\s+|\s+$/g, "");
if (!msg) return;
inp.value = "";
xhrApi("POST", "/rest/v1/chat", { nick: currentUser.nick, msg: msg.substring(0, 180), room: currentRoom }, function() {
loadRoomChat();
});
}
function sendInvite() {
if (!currentUser) return;
var to = document.getElementById("inv-to-nick").value.replace(/^\s+|\s+$/g, "");
if (!to) return;
xhrApi("POST", "/rest/v1/invites", { from_nick: currentUser.nick, to_nick: to.substring(0, 16), room_name: currentRoom }, function() {
document.getElementById("inv-to-nick").value = "";
document.getElementById("invite-box").style.display = "none";
alert("Приглашение отправлено!");
});
}
function loadInvites() {
var listBox = document.getElementById("notif-list");
var badge = document.getElementById("notif-cnt");
xhrApi("GET", "/rest/v1/invites?select=*&order=id.desc&limit=15", null, function(err, invs) {
if (err || !invs) return;
if (badge && invs.length > 0) {
badge.innerHTML = invs.length;
badge.style.display = "inline-block";
}
if (!listBox) return;
if (!invs.length) { listBox.innerHTML = 'Нет новых уведомлений.'; return; }
listBox.innerHTML = "";
var uParam = (currentUser && currentUser.nick) ? ("?u=" + encodeURIComponent(currentUser.nick)) : "";
for (var i = 0; i < invs.length; i++) {
var inv = getArrItem(invs, i);
if (!inv) continue;
var card = document.createElement("div");
card.className = "file-card";
card.innerHTML = "Приглашение для: " + escHtml(inv.to_nick) + "" +
"От " + escHtml(inv.from_nick) + " в «" + escHtml(inv.room_name) + "»" +
"Перейти в чат";
listBox.appendChild(card);
}
});
}
function uploadFile() {
var title = document.getElementById("up-title").value.replace(/^\s+|\s+$/g, "");
var cat = document.getElementById("up-cat").value;
var desc = document.getElementById("up-desc").value.replace(/^\s+|\s+$/g, "");
var fileInput = document.getElementById("up-file");
var pass = document.getElementById("up-pass").value;
var st = document.getElementById("up-status");
if (pass !== ADMIN_PASS) { st.style.color = "#cc0000"; st.innerHTML = "Неверный пароль (2222)!"; return; }
if (!fileInput.files || !fileInput.files.length) { st.style.color = "#cc0000"; st.innerHTML = "Выберите файл!"; return; }
var file = fileInput.files.item(0);
var safeName = (new Date().getTime()) + "" + file.name.replace(/[^A-Za-z0-9.-]/g, "_");
var sizeKb = Math.max(1, Math.round(file.size / 1024));
st.style.color = "#0c4da2"; st.innerHTML = "Загрузка...";
var xhr = new XMLHttpRequest();
xhr.open("POST", SUPABASE_URL + "/storage/v1/object/funclub_files/" + safeName, true);
xhr.setRequestHeader("apikey", SUPABASE_KEY);
xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
xhr.onreadystatechange = function() {
if (xhr.readyState === 4) {
if (xhr.status >= 200 && xhr.status < 300) {
var pubUrl = SUPABASE_URL + "/storage/v1/object/public/funclub_files/" + safeName;
var uParam = (currentUser && currentUser.nick) ? ("?u=" + encodeURIComponent(currentUser.nick)) : "";
xhrApi("POST", "/rest/v1/files", {
title: title || file.name, category: cat, description: desc,
filename: file.name, file_url: pubUrl, size_kb: sizeKb, downloads: 0
}, function(dbErr) {
if (dbErr) { st.style.color = "#cc0000"; st.innerHTML = "Ошибка БД: " + dbErr; return; }
st.style.color = "#008833"; st.innerHTML = "Файл добавлен!";
setTimeout(function() { window.location.href = "index.html" + uParam; }, 600);
});
} else {
st.style.color = "#cc0000"; st.innerHTML = "Ошибка загрузки: " + xhr.status;
}
}
};
xhr.send(file);
}
loadSession();
initFilesPage();
loadInvites();
