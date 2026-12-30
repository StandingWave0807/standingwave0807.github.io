/* 主屏幕网页只接收通知。订阅信息只在用户操作后导出给自己的电脑。 */
(() => {
  'use strict';
  const sheet = document.getElementById('push-sheet');
  if (!sheet) return;
  const body = document.getElementById('push-body');
  let generation = 0;
  const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const action = (text, run, secondary = false) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = secondary ? 'danger' : 'btn pri wide';
    button.textContent = text;
    button.onclick = async () => {
      button.disabled = true;
      try { await run(); } finally { button.disabled = false; }
    };
    body.appendChild(button);
  };
  const message = (text, extra = '') => {
    body.replaceChildren();
    const p = document.createElement('p');
    p.textContent = text;
    body.appendChild(p);
    if (extra) {
      const hint = document.createElement('p');
      hint.textContent = extra;
      hint.className = 'dim small';
      body.appendChild(hint);
    }
  };
  const denied = () => message('系统已关闭通知。', '在 iPhone 的「设置 → 通知 → 邻苯」里允许通知，再回来重新打开这里。');

  async function connected(sub, config, id) {
    if (id !== generation) return;
    const off = () => action('取消这台设备的订阅', async () => {
      try {
        await sub.unsubscribe();
        if (id === generation) await open();
      } catch {
        if (id === generation) message('取消失败，请联网重试。也可以先在电脑暂停通知。');
      }
    }, true);
    if (!/^https:\/\/([a-z0-9-]+\.)*push\.apple\.com\//.test(sub.endpoint)) {
      message('目前只接收 Apple 的网页推送，请在 iPhone 主屏幕上打开「邻苯」。');
      return off();
    }
    if (sub.options?.applicationServerKey && b64(sub.options.applicationServerKey) !== config.vapid) {
      message('电脑发送密钥已变更。请先取消旧订阅，再重新连接。');
      return off();
    }
    try {
      const key = await crypto.subtle.importKey('spki', bytes(config.box),
        {name:'RSA-OAEP', hash:'SHA-256'}, false, ['encrypt']);
      const {endpoint, keys} = sub.toJSON();
      const packet = JSON.stringify([Math.floor(Date.now()/1000), endpoint, keys.p256dh, keys.auth]);
      const code = 'PF1.' + b64(await crypto.subtle.encrypt({name:'RSA-OAEP'}, key, new TextEncoder().encode(packet)));
      if (id !== generation) return;
      const created = Date.now();
      message('手机已订阅。首次使用还要连接电脑。', '把加密连接码粘贴到电脑随身页的「课业通知」。也可以用随身页的「互传」发送。已经验证过的手机无需再连。');
      action('复制连接码 · 10 分钟有效', async () => {
        if (Date.now() - created > 540000) return open();
        try {
          await navigator.clipboard.writeText(code);
          if (id !== generation) return;
          body.firstChild.textContent = '已复制。请在电脑发送验证通知。';
        } catch {
          if (id !== generation) return;
          const input = document.createElement('textarea');
          input.readOnly = true;
          input.value = code;
          input.setAttribute('aria-label', '加密连接码');
          body.firstChild.textContent = '请长按选中并复制连接码。';
          body.firstChild.after(input);
          input.focus();
          input.select();
        }
      });
    } catch {
      if (id !== generation) return;
      message('暂时无法生成连接码。请联网更新网页后再试。');
    }
    off();
  }

  async function open(route = '') {
    const id = ++generation;
    if (!sheet.open) sheet.showModal();
    if (route === 'study') {
      message('有课业需要核对', '请在 Canvas 查看最新截止时间和提交回执。暂缓的事项和进度留在电脑随身页。');
      const link = document.createElement('a');
      link.href = 'https://oc.sjtu.edu.cn/';
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = '打开 Canvas ↗';
      body.appendChild(link);
      action('加入今天的待办', () => {
        sheet.close();
        document.dispatchEvent(new CustomEvent('study-todo'));
      });
      return;
    }
    if (/^[0-9]{6}$/.test(route)) {
      message('在电脑随身页输入这六位数字。', '3 分钟内有效。没有发起连接的话，忽略即可。');
      const pin = document.createElement('output');
      pin.textContent = route;
      body.prepend(pin);
      return;
    }
    if (route === 'test') {
      message('测试通知已到达。', '电脑随身页控制课业通知的开关。');
      return;
    }
    if (!isSecureContext) return message('请用 HTTPS 打开 phenolforever.com/app/。');
    if (!(navigator.standalone || matchMedia('(display-mode: standalone)').matches)) {
      return message('从主屏幕打开「邻苯」', '用 iOS 16.4 或更高版本的 Safari 打开本页，轻点分享，选择「添加到主屏幕」。再点桌面图标，打开课业通知。');
    }
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
      return message('这台设备暂不支持网页通知。请检查系统版本和主屏幕安装方式。');
    }
    if (Notification.permission === 'denied') return denied();
    message('正在检查手机订阅…');
    try {
      const [reg, config] = await Promise.all([
        Promise.race([navigator.serviceWorker.ready, new Promise((_, fail) => setTimeout(fail, 8000))]),
        fetch('/app/notify-keys.json', {cache:'no-store'}).then(r => r.json())
      ]);
      const sub = await reg.pushManager.getSubscription();
      if (id !== generation) return;
      if (sub) return connected(sub, config, id);
      const applicationServerKey = bytes(config.vapid);
      message('只在作业快截止或你选了「稍后提醒」时通知。', '锁屏只显示数量和提醒类型。无需连接账本。配对后，电脑上的随身页需要保持运行，见微需要有最新记录。');
      action('允许课业通知', async () => {
        // 在点击事件中直接订阅，避免等待网络后丢失用户手势。
        try {
          const current = await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey});
          await connected(current, config, id);
        } catch {
          if (id !== generation) return;
          if (Notification.permission === 'denied') return denied();
          message('还没完成订阅。请检查网络和系统通知权限。');
          action('重新检查', () => open());
        }
      });
    } catch {
      if (id !== generation) return;
      message('通知服务还没准备好，请联网刷新后再试。');
      action('重新检查', () => open());
    }
  }

  document.getElementById('push-close').onclick = () => sheet.close();
  sheet.addEventListener('close', () => { generation++; body.replaceChildren(); });
  document.addEventListener('click', e => { if (e.target.closest('[data-push-open]')) open(); });
  const valid = route => /^(study|test|[0-9]{6})$/.test(route);
  function handleHash() {
    const match = /^#notice-(study|test|[0-9]{6})$/.exec(location.hash);
    if (!match) return;
    history.replaceState(null, '', location.pathname + location.search);
    open(match[1]);
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'phenol-notice' && valid(e.data.route)) open(e.data.route);
  });
  window.addEventListener('hashchange', handleHash);
  handleHash();
})();
