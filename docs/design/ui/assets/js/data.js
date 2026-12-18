/* 辰光 Agent · 原型数据与导航配置 */
window.CG_DATA = {
  user: {
    name: '平台管理员',
    short: '管',
    account: 'admin',
    email: 'admin@chenguang.ai',
    role: '超级管理员'
  },
  roles: {
    admin: {
      key: 'admin',
      label: '管理员',
      desc: '超级管理员，拥有平台全部权限',
      isSuperuser: true,
      permissions: ['*']
    },
    operator: {
      key: 'operator',
      label: '只读运营',
      desc: '运营人员，仅拥有各模块查看权限',
      isSuperuser: false,
      permissions: [
        'user:list', 'role:list', 'permission:list',
        'provider:list', 'model:list', 'prompt:list',
        'knowledge:list', 'tool:list', 'agent:list'
      ]
    },
    provider: {
      key: 'provider',
      label: '仅供应商',
      desc: '仅拥有 provider:list 权限',
      isSuperuser: false,
      permissions: ['provider:list']
    }
  },
  nav: [
    { group: '运营', items: [
      { key: 'dashboard', label: '工作台', href: 'dashboard.html', icon: 'grid' }
    ]},
    { group: '智能构建', items: [
      { key: 'agents', label: 'Agent 管理', href: 'agents.html', icon: 'bot', perm: ['agent:list'] },
      { key: 'models', label: '模型管理', href: 'models.html', hrefProvider: 'providers.html', icon: 'cpu', perm: ['model:list', 'provider:list'] },
      { key: 'prompts', label: 'Prompt 管理', href: 'prompts.html', icon: 'file-text', perm: ['prompt:list'] },
      { key: 'knowledge', label: '知识库', href: 'knowledge.html', icon: 'database', perm: ['knowledge:list'] },
      { key: 'tools', label: '工具管理', href: 'tools.html', icon: 'wrench', perm: ['tool:list'] }
    ]},
    { group: '洞察', items: [
      { key: 'conversations', label: '对话日志', href: 'conversations.html', icon: 'message' },
      { key: 'analytics', label: '数据统计', href: 'analytics.html', icon: 'chart' }
    ]},
    { group: '系统管理', items: [
      { key: 'system-users', label: '用户管理', href: 'system-users.html', icon: 'users', perm: ['user:list'] },
      { key: 'system-roles', label: '角色管理', href: 'system-roles.html', icon: 'shield', perm: ['role:list'] },
      { key: 'system-permissions', label: '权限管理', href: 'system-permissions.html', icon: 'lock', perm: ['permission:list'] },
      { key: 'system-api-keys', label: 'API 密钥', href: 'system-api-keys.html', icon: 'key' },
      { key: 'system-audit', label: '审计日志', href: 'system-audit.html', icon: 'list' },
      { key: 'system-alerts', label: '告警规则', href: 'system-alerts.html', icon: 'bell', badge: 2 },
      { key: 'system-settings', label: '系统配置', href: 'system-settings.html', icon: 'sliders' }
    ]}
  ]
};
