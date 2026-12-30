/* 目录和第一题随 HTML 到达。后续章节沿用讲义的脚本加载方式，支持 file://。 */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const data = id => JSON.parse(byId(id).textContent);
  const problems = data('data-problems');
  const chapters = data('data-files');
  const notes = data('data-notes');
  const lookup = new Map(problems.map(p => [p.id, p]));
  const pending = new Map();
  const pane = byId('pane');
  const py = document.body.dataset.lab === 'pylab';
  const key = py ? 'pylab-v1' : 'cpplab2-ch9-16';
  const state = {passed:{}, code:{}, tries:{}, peek:{}, cur:problems[0].id, tab:'lesson', dark:false};

  function readProgress(saved, keepView) {
    if (!saved || typeof saved !== 'object') return;
    for (const k of ['code','passed','tries','peek']) {
      const map = saved[k];
      if (!map || typeof map !== 'object') continue;
      state[k] = keepView ? {...map, ...state[k]} : {...state[k], ...map};
    }
    if (keepView) return;
    if (lookup.has(saved.cur) || (/^book\d+$/.test(saved.cur) && chapters[saved.cur.slice(4)])) {
      state.cur = saved.cur;
    }
    if (['lesson','task','analysis'].includes(saved.tab)) state.tab = saved.tab;
    if (typeof saved.dark === 'boolean') state.dark = saved.dark;
  }
  try { readProgress(JSON.parse(localStorage.getItem(key)), false); } catch (_) {}

  // 读到判题服务中已有的进度后，才允许向它回写。
  let sync = false, saveTimer;
  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) {}
    if (!sync) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      fetch('/api/progress', {method:'POST', body:JSON.stringify(state)}).catch(() => {});
    }, 400);
  }

  function loadScript(url) {
    if (pending.has(url)) return pending.get(url);
    const request = new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      const timeout = setTimeout(() => done(false), 15000);
      function done(ok) {
        clearTimeout(timeout);
        tag.onload = tag.onerror = null;
        tag.remove();
        if (ok) resolve();
        else reject(new Error('无法载入 ' + url));
      }
      tag.onload = () => done(true);
      tag.onerror = () => done(false);
      tag.src = url;
      document.head.appendChild(tag);
    }).finally(() => pending.delete(url));
    pending.set(url, request);
    return request;
  }

  async function loadChapter(ch, book) {
    if (book && !py) {
      await loadScript(`data/cpp-notes-${ch}.js?v=${notes._v[ch]}`);
      notes[ch] = window.LAB_NOTES?.[ch];
      if (!notes[ch]) throw new Error('未找到本章讲义');
      return;
    }
    const file = chapters[ch];
    await loadScript(`data/${file}`);
    const payload = window.LAB_SETS?.[ch];
    if (!payload) throw new Error('未找到本章题目');
    for (const item of payload.problems) Object.assign(lookup.get(item.id), item);
    if (py) notes[ch] = payload.notes;
  }

  // 选择另一题、切回讲义或重试后，迟到的请求只能填充缓存。
  let selection = 0;
  async function open(id, render) {
    const token = ++selection;
    const problem = lookup.get(id);
    const ch = problem ? problem.ch : Number(id.slice(4));
    const ready = () => problem ? problem.lesson_html != null : !!notes[ch];
    if (!ready()) {
      document.body.classList.add('bookmode');
      byId('tabs').style.display = 'none';
      byId('chtag').textContent = `第${ch}章`;
      byId('ptitle').textContent = problem ? problem.title : py ? '知识地图' : '完整讲义';
      pane.scrollTop = 0;
      pane.setAttribute('aria-busy', 'true');
      pane.innerHTML = '<p role="status">正在打开本章…</p>';
      try {
        await loadChapter(ch, !problem);
        if (!ready()) throw new Error('缺少章节内容');
      } catch (_) {
        if (token !== selection) return;
        pane.removeAttribute('aria-busy');
        pane.innerHTML = '<p role="alert">这一章没能加载。可以重试，或从目录选择其他章节。</p><button type="button">重新加载本章</button>';
        pane.querySelector('button').onclick = () => open(id, render);
        return;
      }
    }
    if (token !== selection) return;
    pane.removeAttribute('aria-busy');
    render(problem, notes[ch]);
  }

  async function request(url, type) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(url, {cache:'no-store', signal:controller.signal});
      if (!response.ok) throw new Error('服务不可用');
      return await response[type]();
    } finally {
      clearTimeout(timer);
    }
  }

  // 等 local.js / wandbox.js 接管请求，不让本机网络权限或服务响应挡住阅读。
  function connect({restore, refresh, online, offline}) {
    let touched = false;
    const mark = event => {
      touched = true;
      // 编辑器有 500 ms 的自动保存延时，合并时不能漏掉刚输入的内容。
      if (event.type === 'input' && event.target === byId('ed') && lookup.has(state.cur)) {
        state.code[state.cur] = event.target.value;
      }
    };
    const events = ['pointerdown', 'keydown', 'input', 'click'];
    for (const event of events) document.addEventListener(event, mark, true);
    document.addEventListener('DOMContentLoaded', async () => {
      let service;
      try { service = await request('/ping', 'text'); } catch (_) {}
      if (service !== (py ? 'pylab' : 'cpplab2')) {
        stopTracking();
        return offline();
      }
      setInterval(() => fetch('/ping', {cache:'no-store'}).catch(() => {}), 30000);
      let saved;
      try {
        saved = await request('/api/progress', 'json');
      } catch (_) {
        // 进度不可读时仍可判题，保留浏览器草稿，不覆盖服务端。
      } finally {
        stopTracking();
      }
      if (saved && typeof saved === 'object') {
        if (saved.code) {
          readProgress(saved, touched);
          if (touched) refresh();
          else restore();
        }
        sync = true;
        if (touched) save();
      }
      online();
    }, {once:true});
    function stopTracking() {
      for (const event of events) document.removeEventListener(event, mark, true);
    }
  }

  window.startLab({problems, state, save, open, connect});
})();
