/* 辰光 Agent · 原型公共脚本（外壳渲染、权限演示、交互） */
(function () {
  const DATA = window.CG_DATA;

  /* ---------- Icons ---------- */
  const PATHS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4"/><circle cx="12" cy="3" r="1"/><path d="M9 13h.01M15 13h.01M9 17h6"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4" rx="1"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    'file-text': '<path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z"/><path d="M14 2v5h5M9 13h6M9 17h4"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
    message: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9 2 2-2 2 2 2-3 3-2-2-3 3"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    pause: '<path d="M8 4v16M16 4v16"/>',
    rotate: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.4L3 16M3 12a9 9 0 0 1 15.5-6.4L21 8"/><path d="M21 3v5h-5M3 21v-5h5"/>',
    filter: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
    'chevron-right': '<path d="m9 18 6-6-6-6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    'chevron-left': '<path d="m15 18-6-6 6-6"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    'arrow-up-right': '<path d="M7 17 17 7M7 7h10v10"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    'eye-off': '<path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7c1.5 0 2.9-.4 4.1-1"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    sparkles: '<path d="m12 3 1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 4 9 15 15 0 0 1-4 9 15 15 0 0 1-4-9 15 15 0 0 1 4-9z"/>',
    send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    terminal: '<path d="m4 17 6-6-6-6M12 19h8"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    flask: '<path d="M9 3h6M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7.5 15h9"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>',
    star: '<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2 0-2.8a2 2 0 0 0-3-.2zM12 15l-3-3c.5-4 2.5-7.5 6-10 2.5 0 4 .5 5 1 .5 1 1 2.5 1 5-2.5 3.5-6 5.5-10 6z"/><path d="M9 12H5l1.5-3.5H10M12 15v4l3.5-1.5V13"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
    calendar: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 9.4 4 4 0 0 0 7 17.3"/><path d="M12 12v8M9 17l3 3 3-3"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>'
  };

  function icon(name, cls) {
    const body = PATHS[name] || PATHS.info;
    return `<span class="ic ${cls || ''}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`;
  }
  function hydrateIcons(root) {
    (root || document).querySelectorAll('[data-ic]').forEach((el) => {
      if (el.dataset.icDone === '1') return;
      el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${PATHS[el.dataset.ic] || PATHS.info}</svg>`;
      el.dataset.icDone = '1';
    });
  }
  function logoSvg() {
    return `<svg class="brand-mark" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cg-logo-bg" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stop-color="#3E97F3"/><stop offset="0.55" stop-color="#1A69DC"/><stop offset="1" stop-color="#0E4E9E"/>
        </linearGradient>
        <radialGradient id="cg-logo-sun" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 17) rotate(90) scale(11)">
          <stop stop-color="#DDF5FF"/><stop offset="1" stop-color="#8BD8FA" stop-opacity="0.15"/>
        </radialGradient>
      </defs>
      <rect x="1" y="1" width="38" height="38" rx="11" fill="url(#cg-logo-bg)"/>
      <rect x="1" y="1" width="38" height="38" rx="11" stroke="rgba(255,255,255,0.28)" stroke-width="1"/>
      <circle cx="20" cy="21" r="10" fill="url(#cg-logo-sun)"/>
      <path d="M10.5 25.5a9.5 9.5 0 0 1 19 0" stroke="#EAF8FF" stroke-width="2" stroke-linecap="round"/>
      <path d="M8 25.5h24" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <path d="M20 8.5v3M29.5 11.6l-2 2.1M10.5 11.6l2 2.1" stroke="#D7F2FF" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="20" cy="18.6" r="3" fill="#F4FCFF"/>
    </svg>`;
  }
  window.CGIcon = icon;

  /* ---------- State / permissions ---------- */
  let roleKey = 'admin';
  let forcedRole = null;
  function withRole(href) {
    if (!forcedRole) return href;
    return href + (href.indexOf('?') >= 0 ? '&' : '?') + 'role=' + forcedRole;
  }
  function getRole() { return DATA.roles[roleKey] || DATA.roles.admin; }
  function hasPerm(perm, role) {
    const r = role || getRole();
    if (!perm) return true;
    if (r.isSuperuser) return true;
    return r.permissions.some((p) => {
      if (p === '*') return true;
      if (p === perm) return true;
      if (p.endsWith(':*')) return perm.startsWith(p.slice(0, -1));
      return false;
    });
  }
  function permAllows(permList, role) {
    if (!permList || !permList.length) return true;
    return permList.some((p) => hasPerm(p, role));
  }
  function applyPermissions() {
    const role = getRole();
    document.querySelectorAll('[data-perm]').forEach((el) => {
      const perms = el.dataset.perm.split(',').map((s) => s.trim()).filter(Boolean);
      el.classList.toggle('is-hidden', !permAllows(perms, role));
    });
    document.querySelectorAll('[data-superuser-only]').forEach((el) => {
      el.classList.toggle('is-hidden', !role.isSuperuser);
    });
  }

  /* ---------- Shell ---------- */
  function renderSidebar() {
    const el = document.getElementById('sidebar');
    if (!el) return;
    const navKey = document.body.dataset.nav || '';
    const role = getRole();
    let navHtml = '';
    DATA.nav.forEach((group) => {
      const items = group.items.filter((item) => permAllows(item.perm, role));
      if (!items.length) return;
      navHtml += `<div class="nav-label">${group.group}</div>`;
      items.forEach((item) => {
        let href = item.href;
        if (item.hrefProvider && !hasPerm('model:list', role) && hasPerm('provider:list', role)) href = item.hrefProvider;
        href = withRole(href);
        const active = item.key === navKey ? ' active' : '';
        navHtml += `<a class="nav-item${active}" href="${href}" data-nav-key="${item.key}">${icon(item.icon)}<span>${item.label}</span>${item.badge ? `<span class="nav-badge">${item.badge}</span>` : ''}</a>`;
      });
    });
    el.innerHTML = `
      <a class="sidebar-brand" href="index.html" title="返回原型总览">
        ${logoSvg()}
        <span class="brand-text">
          <span class="brand-name">辰光<em>Agent</em></span>
          <span class="brand-sub">企业智能体平台</span>
        </span>
      </a>
      <div class="ws-switch" title="当前工作空间">
        <span class="ws-badge">辰</span>
        <span class="ws-meta">
          <span class="ws-name">辰光科技 · 生产空间</span>
          <span class="ws-env"><i></i>生产环境 · 运行正常</span>
        </span>
        ${icon('chevron-down')}
      </div>
      <nav class="sidebar-nav" aria-label="主导航">${navHtml}</nav>
      <div class="sidebar-foot">
        <a class="demo-link" href="auth-states.html${forcedRole ? '?role=' + forcedRole : ''}">${icon('shield')}<span>RBAC 权限态演示</span></a>
        <a class="user-card" href="${withRole('profile.html')}">
          <span class="user-avatar">${DATA.user.short}</span>
          <span class="user-meta">
            <span class="user-name">${role.isSuperuser ? DATA.user.name : role.label}</span>
            <span class="user-mail">${DATA.user.email}</span>
          </span>
          ${icon('chevron-right')}
        </a>
      </div>`;
  }

  function renderTopbar() {
    const el = document.getElementById('topbar');
    if (!el) return;
    const raw = document.body.dataset.crumbs || '';
    let crumbs = raw ? raw.split(';').map((s) => { const p = s.split('|'); return { label: p[0], href: p[1] || '' }; }) : [{ label: document.body.dataset.title || '页面', href: '' }];
    let crumbHtml = `<a href="${withRole('dashboard.html')}" aria-label="工作台">${icon('home', 'ic-home')}</a>`;
    crumbs.forEach((c, i) => {
      crumbHtml += `<span class="sep">${icon('chevron-right')}</span>`;
      if (c.href && i < crumbs.length - 1) crumbHtml += `<a href="${withRole(c.href)}">${c.label}</a>`;
      else if (i === crumbs.length - 1) crumbHtml += `<span class="current">${c.label}</span>`;
      else crumbHtml += `<span>${c.label}</span>`;
    });
    const roleInfo = getRole();
    const topName = roleInfo.isSuperuser ? DATA.user.name : roleInfo.label + '（演示）';
    el.innerHTML = `
      <div class="crumb">${crumbHtml}</div>
      <div class="topbar-right">
        <button class="global-search" type="button" data-open-search>
          ${icon('search')}<span>搜索 Agent、Prompt、知识库</span>
          <span class="keys"><kbd>Ctrl</kbd><kbd>K</kbd></span>
        </button>
        <span class="status-pill"><i></i>服务运行正常</span>
        <a class="icon-btn" href="${withRole('system-alerts.html')}" aria-label="告警通知" title="告警通知">${icon('bell')}<span class="dot"></span></a>
        <span class="top-divider"></span>
        <div class="dropdown" data-dropdown>
          <button class="top-user" type="button" data-dropdown-toggle aria-haspopup="menu">
            <span class="user-avatar">${DATA.user.short}</span>
            <span class="top-user-name">${topName}</span>
            ${icon('chevron-down')}
          </button>
          <div class="dropdown-menu" role="menu">
            <div class="dropdown-head">${DATA.user.email}</div>
            <a href="${withRole('profile.html')}">${icon('user')}个人中心</a>
            <a href="${withRole('settings.html')}">${icon('settings')}个人设置</a>
            <a href="auth-states.html${forcedRole ? '?role=' + forcedRole : ''}">${icon('shield')}权限态演示</a>
            <div class="dropdown-sep"></div>
            <a href="login.html">${icon('logout')}退出登录</a>
          </div>
        </div>
      </div>`;
  }

  /* ---------- Toast ---------- */
  let toastRoot;
  function showToast(msg, type) {
    if (!toastRoot) {
      toastRoot = document.createElement('div');
      toastRoot.className = 'toast-root';
      document.body.appendChild(toastRoot);
    }
    const t = document.createElement('div');
    t.className = 'toast ' + (type || 'info');
    const ic = type === 'success' ? 'check-circle' : type === 'warn' ? 'alert' : 'info';
    t.innerHTML = `<span class="toast-ic">${icon(ic)}</span><span>${msg}</span>`;
    toastRoot.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 260); }, 2800);
  }
  window.showToast = showToast;

  /* ---------- Modals ---------- */
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    m.classList.add('open');
    const first = m.querySelector('input:not([type=hidden]), select, textarea, button');
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal(m) { if (m) m.classList.remove('open'); }
  function closeAllModals() { document.querySelectorAll('.modal-backdrop.open').forEach(closeModal); }

  function ensureConfirmModal() {
    if (document.getElementById('cg-confirm-modal')) return;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.id = 'cg-confirm-modal';
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="cg-confirm-title">
        <div class="modal-head">
          <div><div class="modal-title" id="cg-confirm-title">确认操作</div><div class="modal-desc" id="cg-confirm-desc"></div></div>
          <button class="modal-close" type="button" data-modal-close aria-label="关闭">${icon('x')}</button>
        </div>
        <div class="modal-foot">
          <button class="btn btn-secondary" type="button" data-modal-close>取消</button>
          <button class="btn btn-dark" type="button" id="cg-confirm-ok">确认</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
  }
  function confirmAction(opts) {
    ensureConfirmModal();
    const m = document.getElementById('cg-confirm-modal');
    m.querySelector('#cg-confirm-title').textContent = opts.title || '确认操作';
    m.querySelector('#cg-confirm-desc').textContent = opts.desc || '确认执行该操作？';
    const ok = m.querySelector('#cg-confirm-ok');
    ok.textContent = opts.okText || '确认';
    ok.className = 'btn ' + (opts.danger ? 'btn-quiet-danger' : 'btn-primary');
    const clone = ok.cloneNode(true);
    ok.parentNode.replaceChild(clone, ok);
    clone.addEventListener('click', () => {
      closeModal(m);
      showToast(opts.done || '操作已完成', opts.doneType || 'success');
    });
    openModal('cg-confirm-modal');
  }

  /* ---------- Search palette ---------- */
  const SEARCH_ITEMS = [
    { href: 'agents.html', icon: 'bot', title: 'Agent 管理', desc: '查看与编排智能体', perm: 'agent:list' },
    { href: 'models.html', icon: 'cpu', title: '模型管理', desc: '模型与供应商配置', perm: 'model:list' },
    { href: 'providers.html', icon: 'globe', title: '供应商管理', desc: '端点、密钥与连接测试', perm: 'provider:list' },
    { href: 'prompts.html', icon: 'file-text', title: 'Prompt 管理', desc: '模板与版本发布', perm: 'prompt:list' },
    { href: 'knowledge.html', icon: 'database', title: '知识库', desc: '文档与分段检索', perm: 'knowledge:list' },
    { href: 'tools.html', icon: 'wrench', title: '工具管理', desc: '注册与测试调用', perm: 'tool:list' },
    { href: 'system-users.html', icon: 'users', title: '用户管理', desc: '账号与角色分配', perm: 'user:list' },
    { href: 'system-roles.html', icon: 'shield', title: '角色管理', desc: '角色与权限绑定', perm: 'role:list' },
    { href: 'system-permissions.html', icon: 'lock', title: '权限管理', desc: '权限码目录', perm: 'permission:list' }
  ];
  function searchGridHtml() {
    const role = getRole();
    return SEARCH_ITEMS.filter((it) => hasPerm(it.perm, role)).map((it) =>
      `<a class="option-card search-link" href="${withRole(it.href)}">${icon(it.icon)}<span><span class="option-title">${it.title}</span><span class="option-desc">${it.desc}</span></span></a>`
    ).join('');
  }
  function openSearchPalette() {
    let m = document.getElementById('cg-search-modal');
    if (!m) {
      m = document.createElement('div');
      m.className = 'modal-backdrop';
      m.id = 'cg-search-modal';
      m.innerHTML = `
        <div class="modal modal-lg" role="dialog" aria-modal="true" aria-label="全局搜索">
          <div class="modal-head search-head">
            <div class="input-wrap grow">${icon('search')}<input class="input" id="cg-search-input" placeholder="搜索页面、Agent、Prompt、知识库…" autocomplete="off"></div>
            <button class="modal-close" type="button" data-modal-close aria-label="关闭">${icon('x')}</button>
          </div>
          <div class="modal-body search-body">
            <div class="section-label mt-2">快速前往</div>
            <div class="search-grid" id="cg-search-grid"></div>
          </div>
        </div>`;
      document.body.appendChild(m);
      m.querySelector('#cg-search-input').addEventListener('input', (e) => {
        const k = e.target.value.trim().toLowerCase();
        m.querySelectorAll('.search-link').forEach((c) => c.classList.toggle('is-hidden', k && !c.textContent.toLowerCase().includes(k)));
      });
    }
    const grid = m.querySelector('#cg-search-grid');
    if (grid) grid.innerHTML = searchGridHtml();
    const inp = m.querySelector('#cg-search-input');
    if (inp) { inp.value = ''; }
    openModal('cg-search-modal');
    if (inp) setTimeout(() => inp.focus(), 80);
  }

  /* ---------- Generic events ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target;

    const openBtn = t.closest('[data-modal-open]');
    if (openBtn) { e.preventDefault(); openModal(openBtn.dataset.modalOpen); return; }

    const closeBtn = t.closest('[data-modal-close]');
    if (closeBtn) { e.preventDefault(); const m = closeBtn.closest('.modal-backdrop'); closeModal(m); return; }

    if (t.classList && t.classList.contains('modal-backdrop')) { closeModal(t); return; }

    const ddToggle = t.closest('[data-dropdown-toggle]');
    if (ddToggle) {
      e.preventDefault();
      const dd = ddToggle.closest('[data-dropdown]');
      document.querySelectorAll('[data-dropdown].open').forEach((x) => { if (x !== dd) x.classList.remove('open'); });
      dd.classList.toggle('open');
      return;
    }
    if (!t.closest('[data-dropdown]')) document.querySelectorAll('[data-dropdown].open').forEach((x) => x.classList.remove('open'));

    if (t.closest('[data-open-search]')) { e.preventDefault(); openSearchPalette(); return; }

    const tab = t.closest('[data-tab]');
    if (tab) {
      e.preventDefault();
      const scope = tab.closest('[data-tab-scope]') || document;
      const key = tab.dataset.tab;
      scope.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('active', x === tab));
      scope.querySelectorAll('[data-tab-panel]').forEach((p) => p.classList.toggle('active', p.dataset.tabPanel === key));
      return;
    }

    const seg = t.closest('.seg-btn');
    if (seg && seg.parentElement && seg.parentElement.classList.contains('segmented')) {
      e.preventDefault();
      seg.parentElement.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === seg));
      if (seg.dataset.toast) showToast(seg.dataset.toast, 'info');
      else if (seg.dataset.segToast) showToast(seg.dataset.segToast, 'info');
      return;
    }

    const confirmEl = t.closest('[data-confirm]');
    if (confirmEl) {
      e.preventDefault();
      confirmAction({
        title: confirmEl.dataset.confirmTitle || '确认操作',
        desc: confirmEl.dataset.confirm,
        okText: confirmEl.dataset.confirmOk || '确认',
        danger: confirmEl.dataset.confirmDanger === 'true',
        done: confirmEl.dataset.confirmDone || '操作已完成'
      });
      return;
    }

    const toastEl = t.closest('[data-toast]');
    if (toastEl && (toastEl.tagName === 'BUTTON' || toastEl.tagName === 'A')) {
      if (toastEl.tagName === 'BUTTON') e.preventDefault();
      showToast(toastEl.dataset.toast, toastEl.dataset.toastType || 'success');
      const m = toastEl.closest('.modal-backdrop');
      if (m && toastEl.dataset.closeModal !== 'false') setTimeout(() => closeModal(m), 120);
      return;
    }

    const copyEl = t.closest('[data-copy]');
    if (copyEl) {
      e.preventDefault();
      const text = copyEl.dataset.copy;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(() => {});
      showToast('已复制到剪贴板', 'success');
      return;
    }

    const pageBtn = t.closest('.page-btn[data-page-no]');
    if (pageBtn) {
      e.preventDefault();
      const wrap = pageBtn.closest('.pagination');
      if (!wrap) return;
      wrap.querySelectorAll('.page-btn').forEach((b) => b.classList.remove('active'));
      pageBtn.classList.add('active');
      showToast('已切换至第 ' + pageBtn.dataset.pageNo + ' 页', 'info');
      return;
    }

    const tabSwitch = t.closest('[data-toggle-option]');
    if (tabSwitch) {
      const group = tabSwitch.closest('[data-option-group]');
      if (group) {
        group.querySelectorAll('[data-toggle-option]').forEach((x) => {
          x.classList.toggle('active', x === tabSwitch);
          const inp = x.querySelector('input');
          if (inp) inp.checked = x === tabSwitch;
        });
        group.dispatchEvent(new CustomEvent('optionchange', { detail: { value: tabSwitch.dataset.toggleOption } }));
      }
      return;
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('.option-card input[type="radio"]')) {
      const group = el.closest('[data-option-group]');
      if (group) group.querySelectorAll('.option-card').forEach((c) => c.classList.toggle('selected', c.contains(el)));
    }
    if (el.matches('.option-card input[type="checkbox"]')) {
      const card = el.closest('.option-card');
      if (card) card.classList.toggle('selected', el.checked);
    }
    if (el.matches('[data-filter]')) {
      const root = el.closest('[data-filter-root]') || document;
      applyFilters(root);
    }
    if (el.matches('[data-switch-toast]')) {
      showToast(el.checked ? el.dataset.switchToast : (el.dataset.switchOffToast || '已关闭'), el.checked ? 'success' : 'info');
    }
  });

  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('[data-filter]')) {
      const root = el.closest('[data-filter-root]') || document;
      applyFilters(root);
    }
    if (el.matches('input[type="range"]')) updateRange(el);
  });

  function updateRange(el) {
    const min = parseFloat(el.min || '0'), max = parseFloat(el.max || '100');
    const pct = ((parseFloat(el.value) - min) / (max - min)) * 100;
    el.style.setProperty('--pct', pct + '%');
    const out = el.dataset.rangeOut ? document.querySelector(el.dataset.rangeOut) : null;
    if (out) out.textContent = el.dataset.rangeSuffix ? el.value + el.dataset.rangeSuffix : el.value;
  }

  function applyFilters(root) {
    const controls = Array.from(root.querySelectorAll('[data-filter]'));
    const rows = Array.from(root.querySelectorAll('[data-filter-row]'));
    let visible = 0;
    rows.forEach((row) => {
      let show = true;
      controls.forEach((c) => {
        if (c.closest('[data-filter-root]') && c.closest('[data-filter-root]') !== root) return;
        const key = c.dataset.filter;
        const val = (c.value || '').trim().toLowerCase();
        if (!val) return;
        if (key === 'keyword') {
          const hay = (row.dataset.search || row.textContent || '').toLowerCase();
          if (!hay.includes(val)) show = false;
        } else if (key === 'module' && val === '通配') {
          if (!((row.dataset.search || '') + ' ' + (row.textContent || '')).toLowerCase().includes('通配')) show = false;
        } else {
          const field = (row.dataset['f' + key.charAt(0).toUpperCase() + key.slice(1)] || '').toLowerCase();
          if (field !== val) show = false;
        }
      });
      const chipGroup = root.dataset.chipGroup || '';
      if (show && chipGroup) {
        const sysModules = ['user', 'role', 'permission'];
        const isSys = sysModules.indexOf((row.dataset.fModule || '').toLowerCase()) !== -1;
        if (chipGroup === '系统管理' && !isSys) show = false;
        if (chipGroup === '业务模块' && isSys) show = false;
      }
      row.classList.toggle('is-hidden', !show);
      if (show) visible++;
    });
    const counter = root.querySelector('[data-result-count]');
    if (counter) counter.textContent = visible;
    const firstRow = root.querySelector('[data-filter-row]');
    const tbody = firstRow ? firstRow.parentElement : null;
    if (tbody) {
      let emptyRow = tbody.querySelector('[data-filter-empty]');
      if (!emptyRow) {
        emptyRow = document.createElement('tr');
        emptyRow.setAttribute('data-filter-empty', '');
        emptyRow.innerHTML = `<td colspan="12"><div class="empty">${icon('search')}<div class="empty-title">没有匹配的结果</div><div class="hint">请调整关键词或筛选条件后重试</div></div></td>`;
        tbody.appendChild(emptyRow);
        hydrateIcons(emptyRow);
      }
      emptyRow.classList.toggle('is-hidden', visible > 0);
    }
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openSearchPalette();
    }
    if (e.key === 'Escape') {
      closeAllModals();
      document.querySelectorAll('[data-dropdown].open').forEach((x) => x.classList.remove('open'));
    }
  });

  /* Range init + input sync */
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('[data-sync]')) {
      const target = document.getElementById(el.dataset.sync);
      if (target) target.textContent = el.dataset.syncPrefix ? el.dataset.syncPrefix + el.value : el.value;
    }
  });

  /* ---------- Route guard & link role propagation ---------- */
  function isEditMode() { return new URLSearchParams(location.search).get('mode') === 'edit'; }
  const ROUTE_PERMS = {
    dashboard: null, conversations: null, 'conversation-detail': null, analytics: null, 'analytics-costs': null, 'analytics-evaluation': null,
    profile: null, settings: null, 'system-api-keys': null, 'system-audit': null, 'system-alerts': null, 'system-settings': null, 'auth-states': null,
    agents: 'agent:list', 'agent-detail': 'agent:list', 'agent-test': 'agent:list', 'agent-versions': 'agent:list', 'agent-monitor': 'agent:list',
    'agent-form': () => (isEditMode() ? 'agent:update' : 'agent:create'),
    models: 'model:list', 'model-test': 'model:list', 'model-form': () => (isEditMode() ? 'model:update' : 'model:create'), providers: 'provider:list',
    prompts: 'prompt:list', 'prompt-versions': 'prompt:list', 'prompt-form': () => (isEditMode() ? 'prompt:update' : 'prompt:create'),
    knowledge: 'knowledge:list', 'knowledge-detail': 'knowledge:list', 'knowledge-segments': 'knowledge:list', 'knowledge-test': 'knowledge:test', 'knowledge-form': 'knowledge:create',
    tools: 'tool:list', 'tool-detail': 'tool:list', 'tool-form': () => (isEditMode() ? 'tool:update' : 'tool:create'),
    'system-users': 'user:list', 'system-roles': 'role:list', 'system-permissions': 'permission:list'
  };
  function applyRouteGuard() {
    const page = document.body.dataset.page || '';
    if (!page || page === 'login' || page === 'gallery' || page === 'auth-states') return;
    if (document.querySelector('.page-inner[data-blocked="1"]')) return;
    if (!Object.prototype.hasOwnProperty.call(ROUTE_PERMS, page)) return;
    let need = ROUTE_PERMS[page];
    if (typeof need === 'function') need = need();
    if (!need || hasPerm(need)) return;
    const inner = document.querySelector('.page-inner');
    if (!inner) return;
    const role = getRole();
    inner.setAttribute('data-blocked', '1');
    inner.innerHTML = `
      <div class="no-access-page">
        <div class="card no-access-card no-access-lg">
          <div class="no-access-ic">${icon('lock')}</div>
          <h3>无权限访问</h3>
          <p>你当前的角色「${role.label}」没有访问该页面所需的 <span class="code-inline">${need}</span> 权限。如需访问，请联系管理员为你的角色分配对应权限，或切换到有权限的角色查看演示。</p>
          <div class="row justify-center">
            <button class="btn btn-quiet-danger" type="button" data-toast="无权限执行该操作（业务码 403），已停留在当前页" data-toast-type="warn">${icon('shield')}了解权限说明</button>
            <a class="btn btn-primary" href="${withRole('dashboard.html')}">${icon('home')}返回工作台</a>
          </div>
          <p class="hint no-access-foot">路由守卫只校验该路由自身的权限码（如 /agents/create 只需 agent:create）</p>
        </div>
      </div>`;
  }
  function syncRoleLinks() {
    if (!forcedRole) return;
    document.querySelectorAll('a[href]').forEach((a) => {
      if (a.hasAttribute('data-no-role')) return;
      const raw = a.getAttribute('href');
      if (!raw || raw.charAt(0) === '#' || raw.indexOf('.html') === -1) return;
      if (/^(https?:|mailto:|javascript:)/i.test(raw)) return;
      if (raw.indexOf('login.html') === 0 || raw.indexOf('index.html') === 0) return;
      const hashIdx = raw.indexOf('#');
      const hash = hashIdx >= 0 ? raw.slice(hashIdx) : '';
      const base = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
      const qIdx = base.indexOf('?');
      const pathPart = qIdx >= 0 ? base.slice(0, qIdx) : base;
      const params = new URLSearchParams(qIdx >= 0 ? base.slice(qIdx + 1) : '');
      params.set('role', forcedRole);
      a.setAttribute('href', pathPart + '?' + params.toString() + hash);
    });
  }

  /* ---------- Init ---------- */
  function init() {
    const roleParam = new URLSearchParams(location.search).get('role');
    if (roleParam && DATA.roles[roleParam]) { roleKey = roleParam; forcedRole = roleParam; }
    else if (document.body.dataset.role && DATA.roles[document.body.dataset.role]) roleKey = document.body.dataset.role;
    if (document.body.dataset.fixedRole && DATA.roles[document.body.dataset.fixedRole]) { roleKey = document.body.dataset.fixedRole; forcedRole = null; }

    if (document.querySelector('.app-shell')) {
      renderSidebar();
      renderTopbar();
      applyRouteGuard();
      syncRoleLinks();
    }
    hydrateIcons();
    applyPermissions();
    document.querySelectorAll('input[type="range"]').forEach(updateRange);
    if (window.CGCharts) window.CGCharts.renderAll();
  }

  window.CGApp = {
    icon, logoSvg, showToast, openModal, closeModal, closeAllModals, confirmAction,
    getRole,
    setRole(key) {
      if (!DATA.roles[key]) return;
      roleKey = key; forcedRole = key;
      renderSidebar(); renderTopbar(); applyRouteGuard(); syncRoleLinks(); applyPermissions(); hydrateIcons();
    },
    withRole,
    hasPerm, applyPermissions, hydrateIcons, applyFilters
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
