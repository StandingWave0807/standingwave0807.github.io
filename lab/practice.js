/* 目录是实验室根据题库生成的。只筛选当前 DOM，不复制题目、编辑器或进度。 */
(() => {
  const byId = id => document.getElementById(id);
  const side = byId('side'), main = side.closest('.main'), body = document.body;
  const small = matchMedia('(max-width: 1000px)');
  const py = location.pathname.endsWith('pylab.html');
  const index = document.createElement('div');
  index.className = 'pf-index';
  index.innerHTML =
    '<div class="pf-bookhead"><strong>' + (py ? 'Python' : 'C++') + ' 实验室</strong>' +
    '<a href="' + (py ? 'cpp.html' : 'pylab.html') + '?v=10">' + (py ? 'C++' : 'Python') + ' ↗</a></div>' +
    '<div class="pf-search"><input type="search" aria-label="搜索章节、题名或题号" placeholder="搜章节、题名、题号" autocomplete="off">' +
    '<button type="button" title="定位正在看的题或讲义">当前</button></div>' +
    '<p class="pf-empty" hidden>没有找到，试试章节名。</p>';
  side.before(index);
  index.append(side);
  side.setAttribute('aria-label','讲义和习题目录');
  const input = index.querySelector('input');
  const empty = index.querySelector('.pf-empty');
  const clean = s => s.toLocaleLowerCase().replace(/\s/g, '');
  function filter() {
    const q = clean(input.value);
    let heading, chapter = '', found = 0;
    for (const row of side.children) {
      if (row.classList.contains('grp')) {
        heading = row;
        heading.hidden = !!q;
        chapter = clean(heading.textContent);
        continue;
      }
      if (!row.classList.contains('it')) continue;
      row.hidden = !!q && !chapter.includes(q) && !clean(row.dataset.id + ' ' + row.textContent).includes(q);
      row.tabIndex = 0;
      row.setAttribute('role','button');
      if (row.classList.contains('on')) row.setAttribute('aria-current','true');
      else row.removeAttribute('aria-current');
      if (!row.hidden) {
        if (heading) heading.hidden = false;
        found++;
      }
    }
    empty.hidden = !q || !!found;
  }
  input.addEventListener('input', filter);
  function reveal() {
    const active = side.querySelector('.it.on');
    if (active) active.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  index.querySelector('button').onclick = () => {
    input.value = '';
    filter();
    reveal();
  };
  new MutationObserver(() => {
    filter();
    if (!input.value && !small.matches) reveal();
  }).observe(side, {childList:true});
  filter();

  const nav = document.createElement('nav');
  nav.className = 'pf-switch';
  nav.setAttribute('aria-label','实验室视图');
  nav.innerHTML = '<button type="button" data-pane="index">目录</button>' +
    '<button type="button" data-pane="read">阅读</button>' +
    '<button type="button" data-pane="write">写代码</button>' +
    '<button type="button" data-pane="options">工具</button>';
  main.before(nav);
  function show(view) {
    if (view === 'write' && body.classList.contains('bookmode')) view = 'read';
    body.dataset.pane = view;
    for (const b of nav.children) b.setAttribute('aria-pressed', String(b.dataset.pane === view));
    if (view === 'index') reveal();
  }
  const options = document.createElement('div');
  options.className = 'pf-options';
  options.innerHTML = '<p>判题与编译设置</p>';
  const controls = ['btnOnline','btnLocal','btnCfg'].map(byId).filter(Boolean);
  const anchors = controls.map(el => {
    const slot = document.createComment(el.id);
    el.before(slot);
    return slot;
  });
  const kit = document.createElement('a');
  kit.href = py ? 'kit-py/pylab-kit.zip' : 'kit/cpplab-kit.zip';
  kit.download = '';
  kit.textContent = '下载本地判题包 ↓';
  options.append(kit);
  main.append(options);
  function adapt() {
    if (small.matches) {
      for (const control of controls) options.insertBefore(control,kit);
    } else {
      controls.forEach((control,i) => anchors[i].after(control));
    }
  }
  adapt();
  small.addEventListener('change',adapt);
  nav.addEventListener('click', e => {
    if (e.target.dataset.pane) show(e.target.dataset.pane);
  });
  side.addEventListener('click', e => {
    if (e.target.closest('.it')) show('read');
  }, true);
  function keyboard(e) {
    const control = e.target.closest('[role="button"]');
    if (control && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      control.click();
    }
  }
  side.addEventListener('keydown',keyboard);
  const tabs = byId('tabs');
  tabs.querySelectorAll('[data-t]').forEach(el => {
    el.setAttribute('role','button');
    el.tabIndex = 0;
  });
  tabs.addEventListener('keydown',keyboard);
  show('read');
  body.classList.add('pf-ready');
  if (!small.matches) reveal();
})();
