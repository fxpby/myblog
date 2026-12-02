export function normalizeBase(value = '/') {
  if (!value || value === '/') return '/';
  if (!value.startsWith('/') || value.startsWith('//') || /[?#\\\s]/.test(value) || value.split('/').some((part) => part === '.' || part === '..')) throw new Error('BASE_PATH 必须是 / 或 /myblog/ 这样的站内路径');
  return '/' + value.split('/').filter(Boolean).join('/') + '/';
}

// Data models retain root-relative URLs; publication boundaries apply the base once.
export function withBase(value, base = '/') {
  const normalized = normalizeBase(base);
  if (typeof value !== 'string' || normalized === '/' || !value.startsWith('/') || value.startsWith('//')) return value;
  const prefix = normalized.slice(0, -1);
  if (value === prefix || value.startsWith(prefix + '/') || value.startsWith(prefix + '?') || value.startsWith(prefix + '#')) return value;
  return prefix + value;
}

export function withoutBase(value, base = '/') {
  const prefix = normalizeBase(base).replace(/\/$/, '');
  if (!prefix) return value;
  if (value === prefix) return '/';
  return value.startsWith(prefix + '/') ? value.slice(prefix.length) : value;
}
