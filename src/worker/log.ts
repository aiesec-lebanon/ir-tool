// Drizzle puts a failed query's values behind "params:", and those can be notes.
export function logError(event: string, error: unknown, context: Record<string, string | number> = {}): string {
  const message = (error instanceof Error ? error.message : 'unknown').split(/\s*params:/)[0] ?? '';
  console.error({ event, message, ...context });
  return message;
}

export const logEvent = (event: string, context: Record<string, string | number>) => console.log({ event, ...context });
