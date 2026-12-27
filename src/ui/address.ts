// `?off=gv,gta&who=team`: an address people can read, instead of the router's JSON.

export const readAddress = (text: string): Record<string, string> => Object.fromEntries(new URLSearchParams(text));

export function writeAddress(search: Record<string, unknown>): string {
  const known = Object.entries(search).filter(([, value]) => value !== undefined);
  const text = new URLSearchParams(known.map(([key, value]) => [key, String(value)])).toString();
  return text && `?${text.replaceAll('%2C', ',')}`;
}

// From an address each value is text. From a link inside the app it is the value itself.

export const oneOf = <T extends string | number>(all: readonly T[], value: unknown): T | undefined =>
  all.find((one) => `${one}` === `${value}`);

export function someOf<T extends string>(all: readonly T[], value: unknown): T[] | undefined {
  const named = `${value}`.split(',');
  const some = all.filter((one) => named.includes(one));
  return some.length > 0 ? some : undefined;
}

export function idOf(value: unknown): number | undefined {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}
