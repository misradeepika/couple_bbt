export function todayISODate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function formatISODate(input: string): string {
  // Keep it forgiving: strip non-digits, then reinsert hyphens as YYYY-MM-DD
  const digits = input.replace(/[^\d]/g, "").slice(0, 8);
  const parts = [];
  if (digits.length >= 4) parts.push(digits.slice(0, 4));
  else return digits;
  if (digits.length >= 6) parts.push(digits.slice(4, 6));
  else return parts.join("-");
  if (digits.length >= 8) parts.push(digits.slice(6, 8));
  return parts.join("-");
}

export function addDaysISODate(iso: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  const yyyy = Number(m[1]);
  const mm = Number(m[2]);
  const dd = Number(m[3]);
  const d = new Date(yyyy, mm - 1, dd);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const da = String(d.getDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}


