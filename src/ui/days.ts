import { useSyncExternalStore } from 'react';
import { followUps, ago as words } from './copy.ts';

const DAY = 86_400_000;
const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' });
  return (day: string) => formatter.format(Date.parse(day));
};
const weekday = format({ weekday: 'long' });
const short = format({ day: 'numeric', month: 'short' });
export const longDay = format({ day: 'numeric', month: 'long' });
const withYear = format({ day: 'numeric', month: 'short', year: 'numeric' });

const time = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
export const clock = (at: number) => time.format(at);

/** The day where the reader is, not in UTC. */
export function today(now = new Date()): string {
  const two = (n: number) => `${n}`.padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Stays right on a page that is open past midnight. */
export const useToday = () =>
  useSyncExternalStore((changed) => {
    const timer = setInterval(changed, 60_000);
    document.addEventListener('visibilitychange', changed);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', changed);
    };
  }, today);

/** "Feb" and "February 2026", from "2026-02". */
const months = { short: format({ month: 'short' }), long: format({ month: 'long', year: 'numeric' }) };
export const monthShort = (month: string) => months.short(`${month}-01`).slice(0, 3);
export const monthName = (month: string) => months.long(`${month}-01`);

export const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / DAY;
export const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);

/** "Thursday", "18 Jan", and with the year when it is far away. */
export function dayName(day: string, now: string): string {
  const ahead = daysBetween(now, day);
  if (ahead > 1 && ahead < 7) return weekday(day);
  return Math.abs(ahead) < 300 ? short(day) : withYear(day);
}

export function dueName(dueOn: string, now: string): string {
  const ahead = daysBetween(now, dueOn);
  if (ahead < 0) return followUps.daysLate(-ahead);
  if (ahead === 0) return followUps.isToday;
  return ahead === 1 ? followUps.isTomorrow : dayName(dueOn, now);
}

/** "tomorrow", "on Thursday": to stand inside a sentence. */
export function dueWhen(dueOn: string, now: string): string {
  const name = dueName(dueOn, now);
  return daysBetween(now, dueOn) > 1 ? followUps.onDay(name) : name;
}

export function since(day: string, now: string): string {
  const days = Math.max(0, daysBetween(day, now));
  if (days === 0) return words.today;
  return days < 45 ? words.days(days) : words.months(Math.round(days / 30));
}

export function ago(day: string, now: string): string {
  const days = daysBetween(day, now);
  if (days <= 0) return words.today;
  return days === 1 ? words.yesterday : words.ago(since(day, now));
}
