export const parseShortDate = (text: string): string | null | undefined => {
  const t = text.trim();
  if (!t) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  const sapMatch = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/.exec(t);
  let y: number, m: number, d: number;
  if (isoMatch) {
    y = Number(isoMatch[1]); m = Number(isoMatch[2]); d = Number(isoMatch[3]);
  } else if (sapMatch) {
    d = Number(sapMatch[1]); m = Number(sapMatch[2]); y = Number(sapMatch[3]);
    if (y < 100) y += 2000;
  } else {
    return undefined;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return undefined;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

export const shortDateFromIso = (iso: string | null | undefined) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}.${m}.${y.slice(2)}` : '';
};

export const shortDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}`;
