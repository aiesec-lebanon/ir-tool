export type Order = 'day' | 'month';
export type ReadDay = { day: string | null; offer: string | null };
type Parts = { year: number | null; month: number; day: number };

const NUMBERS = /^(\d{1,2})[-/. ](\d{1,2})(?:[-/. ](\d{4}|\d{2}))?(?=$|[ T,])/;
const YEAR_FIRST = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?=$|[ T])/;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const OLDEST = '2000-01-01';
const NOTHING: ReadDay = { day: null, offer: null };

const fullYear = (text: string | undefined) => (text ? Number(text.length === 2 ? `20${text}` : text) : null);

/** Any number above 12 settles it. Null: nothing does, so somebody has to say. */
export function orderOf(texts: string[]): Order | null {
  const pairs = texts.flatMap((text) => {
    const [, first, second] = NUMBERS.exec(text.trim()) ?? [];
    return first && second ? [[Number(first), Number(second)] as const] : [];
  });
  const dayFirst = pairs.some(([first]) => first > 12);
  const monthFirst = pairs.some(([, second]) => second > 12);
  if (dayFirst !== monthFirst) return dayFirst ? 'day' : 'month';
  return pairs.some(([first, second]) => first <= 12 && second <= 12 && first !== second) ? null : 'day';
}

export function readDay(text: string, order: Order, today: string): ReadDay {
  const parts = partsOf(text.trim(), order);
  if (!parts || parts.month < 1 || parts.month > 12 || parts.day < 1 || parts.day > 31) return NOTHING;
  const { year } = parts;
  if (year !== null) {
    const { day, exact } = inMonth({ ...parts, year });
    if (day > today || day < OLDEST) return NOTHING;
    return exact ? { day, offer: null } : { day: null, offer: day };
  }
  const thisYear = Number(today.slice(0, 4));
  const { day } = inMonth({ ...parts, year: thisYear });
  return { day: null, offer: day > today ? inMonth({ ...parts, year: thisYear - 1 }).day : day };
}

function partsOf(text: string, order: Order): Parts | null {
  const [, y, m, d] = YEAR_FIRST.exec(text) ?? [];
  if (y) return { year: Number(y), month: Number(m), day: Number(d) };
  const [, first, second, year] = NUMBERS.exec(text) ?? [];
  if (first && second) {
    const [a, b] = [Number(first), Number(second)];
    const monthFirst = a > 12 ? false : b > 12 ? true : order === 'month';
    return { year: fullYear(year), month: monthFirst ? a : b, day: monthFirst ? b : a };
  }
  const month = (text.toLowerCase().match(/\p{L}+/gu) ?? []).map((word) => MONTHS.indexOf(word.slice(0, 3)) + 1);
  const [day, inWords] = text.match(/\d+/g) ?? [];
  const named = month.find((n) => n > 0);
  return named && day ? { year: fullYear(inWords), month: named, day: Number(day) } : null;
}

/** The 31st of a shorter month is its last day. */
function inMonth({ year, month, day }: Parts & { year: number }) {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const two = (n: number) => `${n}`.padStart(2, '0');
  return { day: `${year}-${two(month)}-${two(Math.min(day, last))}`, exact: day <= last };
}
