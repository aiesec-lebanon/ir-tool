declare module '*/migrations.js' {
  const migrations: Parameters<typeof import('drizzle-orm/durable-sqlite/migrator').migrate>[1];
  export default migrations;
}
