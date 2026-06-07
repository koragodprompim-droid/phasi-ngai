const ls = () => window.localStorage;
window.storage = window.storage || {
  get: async (k) => { const v = ls().getItem(k); return v === null ? null : { key: k, value: v }; },
  set: async (k, v) => { ls().setItem(k, v); return { key: k, value: v }; },
  delete: async (k) => { ls().removeItem(k); return { key: k, deleted: true }; },
  list: async (p = "") => ({ keys: Object.keys(ls()).filter((k) => k.startsWith(p)) }),
};
