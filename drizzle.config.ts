import { defineConfig } from "drizzle-kit";

/**
 * `npm run db:generate` 로 migrations/*.sql 을 만들고
 * `wrangler d1 migrations apply` 로 적용한다.
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./migrations",
});
