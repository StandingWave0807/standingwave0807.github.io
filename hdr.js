/* 内页共享的页头。沿用原导航和内容节点，笔记重新生成后也用同一版式。 */
(function () {
  'use strict';
  var WD = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

  function p(n) { return (n < 10 ? "0" : "") + n; }

  function identity(h) {
    var mark = h.querySelector("[data-pf-home]") || document.createElement("a");
    mark.href = h.querySelector("#btnHome") ? "../" : "/";
    mark.className = "pf-brand";
    mark.setAttribute("aria-label", "phenolforever 首页");
    mark.innerHTML = '<svg viewBox="0 -10 58 55" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
      '<path d="M4 18 18 10 32 18 32 34 18 42 4 34Z M18 10V3 M32 18 39 14"/><circle cx="18" cy="26" r="9.15"/>' +
      '<g font-family="Georgia,serif" font-size="11" font-style="normal" font-weight="400" stroke="none" fill="currentColor"><text x="13.8" y=".8">OH</text><text x="40" y="14">OH</text></g></svg>' +
      '<span>phenolforever</span>';
    if (!mark.parentNode) h.prepend(mark);
  }

  function reading(h) {
    var mid = document.querySelector(".mid"), side = document.querySelector("nav.side");
    if (!mid || !side) return;
    var title = h.querySelector("h1"), tag = h.querySelector(".chtag"), count = h.querySelector(".passcount");
    var notes = document.getElementById("filters"), work = document.getElementById("closed");
    var missing = tag.textContent === "404";
    var kind = notes ? "notes" : work ? "work" : missing ? "missing" : "article";
    document.body.classList.add("pf-page", "pf-" + kind);
    side.setAttribute("aria-label", "主站导航");
    var labels = ["首页", "笔记", "作品", "C++", "Python"];
    side.querySelectorAll(".it .nm").forEach(function (el, i) {
      el.dataset.short = labels[i] || el.textContent;
      el.parentElement.setAttribute("aria-label", el.textContent);
    });
    var active = side.querySelector(".on");
    if (active) active.setAttribute("aria-current", kind === "article" ? "location" : "page");
    var mast = document.createElement("div");
    mast.className = "pf-mast";
    var meta = document.createElement("div");
    meta.className = "pf-meta";
    if (kind === "article") {
      var back = document.createElement("a");
      back.href = "/notes.html";
      back.textContent = "← 笔记与文件";
      meta.append(back);
    }
    meta.append(tag);
    if (count) meta.append(count);
    mast.append(meta, title);
    var duplicate = mid.querySelector(".pane > h2.pt:first-child");
    if (duplicate && (missing || duplicate.textContent === title.textContent)) {
      if (missing) title.textContent = duplicate.textContent;
      duplicate.remove();
    }
    if (notes || work) {
      var intro = mid.querySelector(".pane > p:first-child");
      if (intro) mast.append(intro);
      var ornament = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      ornament.setAttribute("viewBox", "0 0 240 76");
      ornament.setAttribute("aria-hidden", "true");
      var order = notes ? 2 : 4;
      for (var i = -6; i <= 6; i++) {
        var line = document.createElementNS(ornament.namespaceURI, "path"), d = "";
        for (var j = 0; j <= 144; j++) {
          var y = 38 + 32 * Math.sin(order * Math.PI * j / 144) * i / 6;
          d += (j ? "L" : "M") + (j * 236 / 144 + 2).toFixed(1) + " " + y.toFixed(1);
        }
        line.setAttribute("d", d);
        line.setAttribute("opacity", Math.abs(i) === 6 ? ".87" : ".23");
        ornament.append(line);
      }
      mast.append(ornament);
    }
    mid.prepend(mast);
  }

  function boot() {
    var h = document.querySelector("header");
    var anchor = document.getElementById("btnTheme");
    if (!h || !anchor) return;
    if (document.body.classList.contains("bookmode") && !document.body.classList.contains("editmode") &&
        !document.getElementById("side")) reading(h);
    identity(h);
    anchor.setAttribute("aria-label", "切换明暗主题");
    if (document.body.classList.contains("pf-vault")) return;

    var s = document.createElement("span");
    s.className = "passcount mono";
    s.id = "hdr-clock";
    s.title = "这台电脑的本地时间";
    h.insertBefore(s, anchor);

    function tick() {
      var d = new Date();
      var date = (d.getMonth() + 1) + "-" + p(d.getDate()) + " " + WD[d.getDay()];
      s.title = date + " · 本地时间";
      s.textContent = (innerWidth < 980 ? "" : date + " ") +
                      p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
    }
    tick();
    /* 页面在后台时不必走秒，切回来再对齐 */
    setInterval(function () { if (!document.hidden) tick(); }, 1000);
    document.addEventListener("visibilitychange", tick);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
