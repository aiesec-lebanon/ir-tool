import { z } from 'zod';

// `?off=gv,gta&who=team`: an address people can read, instead of the router's JSON.

export const readAddress = (text: string): Record<string, string> => Object.fromEntries(new URLSearchParams(text));

export function writeAddress(search: Record<string, unknown>): string {
  const known = Object.entries(search).filter(([, value]) => value !== undefined);
  const text = new URLSearchParams(known.map(([key, value]) => [key, String(value)])).toString();
  return text && `?${text.replaceAll('%2C', ',')}`;
}

export const listOf = <T extends z.ZodType>(item: T) =>
  z
    .preprocess((value) => (typeof value === 'string' ? value.split(',') : value), z.array(item))
    .optional()
    .catch(undefined);
