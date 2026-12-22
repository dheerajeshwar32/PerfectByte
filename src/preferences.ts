export const limits = [25, 50, 100, 200] as const;

export function favoriteLimit() {
  try {
    const saved = Number(localStorage.getItem('perfectbyte:limit'));
    return limits.find(n => n === saved);
  } catch { return undefined; }
}

export function saveLimit(kb: number | undefined) {
  try {
    if (kb === undefined) localStorage.removeItem('perfectbyte:limit');
    else localStorage.setItem('perfectbyte:limit', String(kb));
    return true;
  } catch { return false; }
}
