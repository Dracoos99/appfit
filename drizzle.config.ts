import { defineConfig } from 'drizzle-kit';

// Migrations for user.db: npx drizzle-kit generate --name <change>
export default defineConfig({
  dialect: 'sqlite',
  driver: 'expo',
  schema: './src/db/schema.ts',
  out: './src/db/migrations',
});
