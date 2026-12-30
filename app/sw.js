/* 只缓存 App 外壳，好让没网时也能打开、看本机副本、记账（联网后再同步）。
   数据本身不经过这里：GitHub API 的请求一律直连，不缓存。
   改了外壳文件就把 VERSION 加一。 */
var VERSION = "phenol-app-8";
var SHELL = ["/app/", "/app/app.css", "/app/app.js", "/app/notify.js", "/app/notify-keys.json", "/sync.js", "/bills.js", "/app/manifest.webmanifest", "/app/icon-180.png", "/favicon.svg"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL.map(function (path) { return new Request(path, {cache:"reload"}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^phenol-app-\d+$/.test(k) && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* 先走网络（拿到最新版），断网再用缓存 */
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  var path = u.pathname === "/app/index.html" ? "/app/" : u.pathname;
  if (SHELL.indexOf(path) < 0) return;
  if (u.searchParams.has("check")) return;
  function cached() {
    return caches.open(VERSION).then(function (c) { return c.match(path); }).then(function (r) { return r || Response.error(); });
  }
  e.respondWith(fetch(e.request, {cache:"no-cache"}).then(function (r) {
    if (!r.ok) return cached();
    var cp = r.clone();
    return caches.open(VERSION).then(function (c) { return c.put(path, cp); })
      .catch(function () {}).then(function () { return r; });
  }, cached));
});

/* 始终展示可见通知。只识别数量和验证码，拒绝来自载荷的任意文案、链接。 */
self.addEventListener("push", function (e) {
  var data = {};
  try { data = e.data.json() || {}; } catch (_) {}
  var title = "邻苯", body = "有课业需要核对。", route = "study";
  function count(n) { return Number.isSafeInteger(n) && n > 0 && n <= 9999 ? n : 0; }
  if (data.kind === "verify" && typeof data.pin === "string" && /^[0-9]{6}$/.test(data.pin)) {
    route = data.pin;
    title = "邻苯 · 连接电脑";
    body = "验证码 " + route + "，3 分钟内有效。";
  } else if (data.kind === "test") {
    route = "test";
    body = "测试成功，手机能收到课业通知了。";
  } else if (data.kind === "study") {
    var due = count(data.due), later = count(data.later);
    title = "邻苯 · 课业";
    if (due || later) body = [
      due ? due + " 项作业将在 1 小时内截止，请核对回执。" : "",
      later ? later + " 件暂缓的事到时间了。" : ""
    ].join("");
  }
  e.waitUntil(self.registration.showNotification(title, {
    body: body, icon: "/app/icon-180.png", data: {route: route}
  }));
});

self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  var route = (e.notification.data || {}).route;
  if (typeof route !== "string" || !/^(study|test|[0-9]{6})$/.test(route)) route = "study";
  e.waitUntil(self.clients.matchAll({type:"window"}).then(function (windows) {
    var win = windows.find(function (client) {
      var u = new URL(client.url);
      return u.origin === self.location.origin && (u.pathname === "/app/" || u.pathname === "/app/index.html");
    });
    if (!win) return self.clients.openWindow("/app/#notice-" + route);
    win.postMessage({type:"phenol-notice", route:route});
    return win.focus();
  }));
});
