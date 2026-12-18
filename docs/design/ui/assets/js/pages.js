/* 辰光 Agent · 页面级交互（登录、表单预览、权限态演示等） */
(function () {
  const page = document.body.dataset.page || '';

  /* ---------- Login ---------- */
  if (page === 'login') {
    const codes = ['7K3P', 'M4R9', 'B8WQ', 'T2NX', 'H6YD'];
    let codeIdx = 0;
    const captchaBox = document.getElementById('captcha-box');
    const captchaInput = document.getElementById('captcha-input');
    const captchaSvg = document.getElementById('captcha-svg');
    const errorBox = document.getElementById('auth-error');
    const errorText = document.getElementById('auth-error-text');
    const form = document.getElementById('login-form');

    function drawCaptcha() {
      const code = codes[codeIdx];
      const demoCode = document.getElementById('demo-code');
      if (demoCode) demoCode.textContent = code;
      const chars = code.split('').map((ch, i) => {
        const x = 20 + i * 23;
        const y = 29 + (i % 2 === 0 ? -2 : 2);
        const rot = [-10, 7, -5, 9][i];
        return `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" font-family="Bahnschrift, Consolas, monospace" font-size="22" font-weight="700" fill="#13528F">${ch}</text>`;
      }).join('');
      captchaSvg.innerHTML = `
        <rect width="118" height="44" fill="#DCEFFC"/>
        <path d="M0 30 Q 28 14 58 27 T 118 20" stroke="#8CC8EC" stroke-width="1.4" fill="none" opacity="0.8"/>
        <path d="M0 17 Q 40 34 78 18 T 118 30" stroke="#B2DDF6" stroke-width="1.2" fill="none" opacity="0.9"/>
        <circle cx="16" cy="12" r="2" fill="#6FB9E9" opacity="0.7"/>
        <circle cx="96" cy="36" r="1.6" fill="#4A9BDC" opacity="0.6"/>
        ${chars}`;
    }
    function showError(msg) {
      errorText.textContent = msg;
      errorBox.classList.add('show');
    }
    function hideError() { errorBox.classList.remove('show'); }
    if (captchaSvg) drawCaptcha();

    if (captchaBox) {
      captchaBox.addEventListener('click', () => {
        codeIdx = (codeIdx + 1) % codes.length;
        drawCaptcha();
        if (captchaInput) captchaInput.value = '';
        hideError();
        if (window.showToast) window.showToast('验证码已刷新，有效期 5 分钟', 'info');
      });
    }
    const eyeBtn = document.getElementById('pwd-eye');
    const pwdInput = document.getElementById('password-input');
    if (eyeBtn && pwdInput) {
      eyeBtn.addEventListener('click', () => {
        const show = pwdInput.type === 'password';
        pwdInput.type = show ? 'text' : 'password';
        eyeBtn.dataset.ic = show ? 'eye-off' : 'eye';
        eyeBtn.innerHTML = `<span class="ic" data-ic="${eyeBtn.dataset.ic}"></span>`;
        window.CGApp.hydrateIcons(eyeBtn);
      });
    }
    const fillBtn = document.getElementById('demo-fill');
    if (fillBtn) {
      fillBtn.addEventListener('click', () => {
        document.getElementById('username-input').value = 'admin';
        document.getElementById('password-input').value = '123456';
        const ci = document.getElementById('captcha-input');
        ci.value = codes[codeIdx];
        hideError();
        window.showToast('已填入演示账号与验证码', 'success');
      });
    }
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('username-input').value.trim();
        const password = document.getElementById('password-input').value;
        const captcha = (captchaInput.value || '').trim().toUpperCase();
        if (!username || !password) { showError('请输入用户名和密码'); return; }
        if (!captcha) { showError('验证码不存在或已过期（业务码 10001），请刷新后重试'); return; }
        if (captcha !== codes[codeIdx]) { showError('验证码错误（业务码 10005），请重新输入'); return; }
        const users = {
          admin: { password: '123456', active: true, redirect: 'dashboard.html' },
          operator: { password: '123456', active: true, redirect: 'dashboard.html?role=operator' },
          guest: { password: '123456', active: false }
        };
        const account = users[username];
        if (!account) { showError('用户不存在（业务码 10002），请检查用户名'); return; }
        if (!account.active) { showError('用户已被禁用（业务码 10004），请联系管理员'); return; }
        if (password !== account.password) { showError('密码错误（业务码 10003），请重新输入'); return; }
        hideError();
        const btn = form.querySelector('button[type="submit"]');
        if (btn) { btn.textContent = '正在进入工作台…'; btn.classList.add('is-disabled'); }
        setTimeout(() => { window.location.href = account.redirect; }, 420);
      });
      form.addEventListener('input', hideError);
    }
  }

  /* ---------- Edit-mode form hydration ---------- */
  if (page === 'agent-form' || page === 'model-form' || page === 'prompt-form' || page === 'tool-form') {
    const isEdit = new URLSearchParams(location.search).get('mode') === 'edit';
    if (isEdit) {
      document.querySelectorAll('[data-create-only]').forEach((el) => el.classList.add('is-hidden'));
      document.querySelectorAll('[data-edit-only]').forEach((el) => el.classList.remove('is-hidden'));
      document.querySelectorAll('[data-edit-value]').forEach((el) => {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.value = el.dataset.editValue;
        else if (el.tagName === 'SELECT') el.value = el.dataset.editValue;
        else el.textContent = el.dataset.editValue;
      });
      document.querySelectorAll('[data-edit-check]').forEach((el) => {
        const card = el.closest('.option-card');
        el.checked = card ? card.classList.contains('selected') : true;
      });
      document.querySelectorAll('.option-card input[type="checkbox"]').forEach((el) => {
        const card = el.closest('.option-card');
        if (card && !el.closest('[data-create-only]')) card.classList.toggle('selected', el.checked);
      });
      document.querySelectorAll('[data-edit-select]').forEach((el) => { el.classList.add('selected'); const i = el.querySelector('input'); if (i) i.checked = true; });
      const title = document.querySelector('[data-page-title]');
      if (title) title.textContent = title.dataset.editTitle || title.textContent;
      const crumb = document.querySelector('[data-edit-crumb]');
      if (crumb) crumb.textContent = '编辑';
      const submit = document.querySelector('[data-submit-label]');
      if (submit) submit.textContent = submit.dataset.editLabel || '保存修改';
      const back = document.querySelector('[data-back-link]');
      if (back) back.setAttribute('href', back.dataset.editHref || back.getAttribute('href'));
      const form = document.querySelector('form[data-form]');
      if (form) form.setAttribute('action', form.dataset.editAction || form.getAttribute('action'));
    } else {
      document.querySelectorAll('[data-edit-only]').forEach((el) => el.classList.add('is-hidden'));
    }
  }

  /* ---------- Prompt editor live preview ---------- */
  if (page === 'prompt-form') {
    const content = document.getElementById('prompt-content');
    const preview = document.getElementById('prompt-preview');
    if (content && preview) {
      const render = () => {
        const inputs = Array.from(document.querySelectorAll('[data-var-input]'));
        const vars = {};
        inputs.forEach((i) => { vars[i.dataset.varInput] = i.value; });
        let text = content.value || '';
        text = text.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (m, name) => {
          if (Object.prototype.hasOwnProperty.call(vars, name) && vars[name] !== '') return `\u0001${vars[name]}\u0002`;
          return m;
        });
        const safe = text.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
        preview.innerHTML = safe.replace(/\u0001([^\u0002]*)\u0002/g, '<span class="ph">$1</span>')
          .replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, '<span class="ph">{{$1}}</span>');
      };
      content.addEventListener('input', render);
      document.querySelectorAll('[data-var-input]').forEach((i) => i.addEventListener('input', render));
      render();
    }
    const table = document.getElementById('var-table-body');
    const addVar = document.getElementById('add-var');
    if (table && addVar) {
      addVar.addEventListener('click', () => {
        const row = document.createElement('tr');
        row.innerHTML = `<td><input class="input" placeholder="变量名" value="new_var" /></td>
          <td><select class="select"><option>string</option><option>number</option><option>boolean</option><option>text</option></select></td>
          <td><input class="input" placeholder="说明" value="新增变量" /></td>
          <td class="align-center"><button type="button" class="action-btn" title="移除">${window.CGIcon('x')}</button></td>`;
        table.appendChild(row);
        window.showToast('已添加变量定义，请在正文中使用 {{变量名}} 引用', 'success');
      });
    }
  }

  /* ---------- Tool type switch ---------- */
  if (page === 'tool-form') {
    const group = document.querySelector('[data-tool-types]');
    const preview = document.getElementById('fc-preview');
    const defs = {
      http_api: `{\n  "type": "function",\n  "function": {\n    "name": "query_order_status",\n    "description": "根据订单号查询物流与订单状态",\n    "parameters": {\n      "type": "object",\n      "properties": {\n        "order_no": { "type": "string", "description": "订单编号" }\n      },\n      "required": ["order_no"]\n    }\n  }\n}`,
      custom_function: `{\n  "type": "function",\n  "function": {\n    "name": "calculate_score",\n    "description": "根据规则计算客户健康度评分",\n    "parameters": {\n      "type": "object",\n      "properties": {\n        "customer_id": { "type": "string" },\n        "period": { "type": "string", "enum": ["30d", "90d"] }\n      },\n      "required": ["customer_id"]\n    }\n  }\n}`,
      builtin: `{\n  "type": "function",\n  "function": {\n    "name": "web_search",\n    "description": "使用内置搜索引擎检索公开信息",\n    "parameters": {\n      "type": "object",\n      "properties": {\n        "query": { "type": "string", "description": "检索关键词" }\n      },\n      "required": ["query"]\n    }\n  }\n}`
    };
    function applyType(v) {
      document.querySelectorAll('[data-type-panel]').forEach((p) => p.classList.toggle('is-hidden', p.dataset.typePanel !== v));
      if (preview && defs[v]) preview.textContent = defs[v];
    }
    if (group) {
      group.addEventListener('optionchange', (e) => applyType(e.detail.value));
      const active = group.querySelector('.type-card.active');
      if (active) applyType(active.dataset.toggleOption);
    }
  }

  /* ---------- Auth states demo ---------- */
  if (page === 'auth-states') {
    const label = document.getElementById('demo-role-label');
    const desc = document.getElementById('demo-role-desc');
    const permCount = document.getElementById('demo-perm-count');
    const modelNote = document.getElementById('model-entry-note');
    const hideForbidden = document.getElementById('forbidden-hint');
    const toastRole = document.getElementById('toast-role-text');
    function syncRoleUI(key) {
      const role = window.CGApp.getRole();
      const icon = window.CGIcon;
      if (label) label.textContent = role.label;
      if (desc) desc.textContent = role.desc;
      if (permCount) permCount.textContent = role.isSuperuser ? '全部 48 项权限' : role.permissions.length + ' 项权限';
      document.querySelectorAll('[data-demo-role]').forEach((b) => b.classList.toggle('active', b.dataset.demoRole === key));
      document.querySelectorAll('[data-role-show]').forEach((el) => {
        const roles = el.dataset.roleShow.split(',');
        el.classList.toggle('is-hidden', !roles.includes(key));
      });
      document.querySelectorAll('[data-has-perm]').forEach((el) => {
        const ok = window.CGApp.hasPerm(el.dataset.hasPerm);
        el.className = 'matrix-state ' + (ok ? 'yes' : 'no');
        el.innerHTML = icon(ok ? 'check' : 'x') + '<span>' + (ok ? (el.dataset.yes || '可见') : (el.dataset.no || '无权限')) + '</span>';
      });
      document.querySelectorAll('[data-has-any]').forEach((el) => {
        const perms = el.dataset.hasAny.split(',');
        const ok = perms.some((p) => window.CGApp.hasPerm(p));
        el.className = 'matrix-state ' + (ok ? 'yes' : 'no');
        el.innerHTML = icon(ok ? 'check' : 'x') + '<span>' + (ok ? (el.dataset.yes || '可见') : (el.dataset.no || '无权限')) + '</span>';
      });
      if (modelNote) {
        if (window.CGApp.hasPerm('model:list')) modelNote.textContent = '→ /models（模型列表，页内可见供应商管理入口）';
        else if (window.CGApp.hasPerm('provider:list')) modelNote.textContent = '→ /models/providers（直接进入供应商管理）';
        else modelNote.textContent = '菜单隐藏';
      }
      if (toastRole) toastRole.textContent = role.isSuperuser ? '管理员：全部菜单与操作按钮可见' : role.label + '：已按权限裁剪菜单与操作按钮';
      const sidebarRole = document.querySelector('.sidebar .user-name');
      if (sidebarRole) sidebarRole.textContent = role.isSuperuser ? '平台管理员' : role.label;
      // 同步无权限页示例与角色卡片高亮
      document.querySelectorAll('[data-demo-card]').forEach((card) => card.classList.toggle('active-demo', card.dataset.demoCard === key));
    }
    const params = new URLSearchParams(location.search);
    const initial = params.get('role') || 'operator';
    if (window.CG_DATA.roles[initial]) window.CGApp.setRole(initial);
    syncRoleUI(initial);
    document.querySelectorAll('[data-demo-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.demoRole;
        if (!window.CG_DATA.roles[key]) return;
        window.CGApp.setRole(key);
        syncRoleUI(key);
        window.showToast('已切换演示角色：' + window.CG_DATA.roles[key].label, 'info');
      });
    });
    // 角色示例按钮：无权限时点击展示 403 提示，而不是跳转
    document.querySelectorAll('[data-demo-link]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const need = link.dataset.demoLink;
        if (need && !window.CGApp.hasPerm(need)) {
          e.preventDefault();
          window.showToast('无权限执行该操作（业务码 403），已停留在当前页', 'warn');
        }
      });
    });
  }

  /* ---------- Version selector (Agent / Prompt versions) ---------- */
  if (page === 'agent-versions' || page === 'prompt-versions') {
    document.querySelectorAll('[data-version-item]').forEach((item) => {
      item.addEventListener('click', () => {
        const scope = item.closest('[data-version-scope]') || document;
        scope.querySelectorAll('[data-version-item]').forEach((x) => x.classList.toggle('active', x === item));
        const map = item.dataset;
        const allowed = ['version', 'changelog', 'time', 'author', 'model', 'temp', 'maxtokens', 'changes', 'vars', 'agents', 'content', 'prompt'];
        Object.keys(map).forEach((k) => {
          if (k.indexOf('v') !== 0 || k.length < 2) return;
          const field = k.slice(1).toLowerCase();
          if (allowed.indexOf(field) === -1) return;
          const idTarget = document.getElementById('ver-' + field);
          if (idTarget) idTarget.textContent = map[k];
          scope.querySelectorAll('[data-ver="' + field + '"]').forEach((el) => { el.textContent = map[k]; });
        });
        if (map.vVersion) {
          document.querySelectorAll('[data-confirm]').forEach((el) => {
            const txt = el.getAttribute('data-confirm') || '';
            if (txt.indexOf('回滚到') !== -1) {
              el.setAttribute('data-confirm', txt.replace(/（v[\d.]+）/g, '（' + map.vVersion + '）'));
            }
            const done = el.getAttribute('data-confirm-done') || '';
            if (done.indexOf('已回滚至') !== -1) {
              el.setAttribute('data-confirm-done', done.replace(/至 v[\d.]+/, '至 ' + map.vVersion));
            }
          });
        }
      });
    });
  }

  /* ---------- Prompt form variable preview in edit mode ---------- */
  if (page === 'prompt-form') {
    const isEdit = new URLSearchParams(location.search).get('mode') === 'edit';
    if (isEdit) {
      const content = document.getElementById('prompt-content');
      if (content) content.dispatchEvent(new Event('input'));
    }
  }

  /* ---------- Table row check-all ---------- */
  document.querySelectorAll('[data-check-all]').forEach((master) => {
    master.addEventListener('change', () => {
      const scope = master.closest('table') || document;
      scope.querySelectorAll('tbody [data-row-check]').forEach((c) => { c.checked = master.checked; });
    });
  });
})();

/* ---------- Role assign: select all / clear ---------- */
document.querySelectorAll('[data-check-all-roles]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const val = btn.dataset.checkAllRoles === 'true';
    const scope = btn.closest('.modal-backdrop') || document;
    scope.querySelectorAll('[data-role-check]').forEach((c) => {
      c.checked = val;
      const card = c.closest('.option-card');
      if (card) card.classList.toggle('selected', val);
    });
  });
});

/* ---------- Role permission assignment modal ---------- */
(function () {
  const modal = document.getElementById('modal-assign-perm');
  if (!modal) return;
  function update() {
    const n = Array.from(modal.querySelectorAll('[data-perm-check]')).filter((c) => c.checked).length;
    modal.querySelectorAll('#perm-selected-count, #perm-selected-count-foot').forEach((el) => { el.textContent = n; });
  }
  modal.addEventListener('change', (e) => {
    if (e.target.matches('[data-perm-check]')) update();
  });
  modal.querySelectorAll('[data-perm-bulk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.permBulk;
      modal.querySelectorAll('[data-perm-check]').forEach((c) => {
        if (mode === 'all') c.checked = true;
        else if (mode === 'none') c.checked = false;
        else c.checked = c.dataset.kind === 'read';
      });
      update();
    });
  });
})();

/* ---------- Module quick chips (permissions page) ---------- */
(function () {
  const chips = document.querySelectorAll('[data-module-chip]');
  if (!chips.length) return;
  const root = document.querySelector('[data-filter-root]');
  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      chips.forEach((c) => c.classList.toggle('active', c === chip));
      root.dataset.chipGroup = chip.dataset.moduleChip || '';
      window.CGApp.applyFilters(root);
    });
  });
})();
