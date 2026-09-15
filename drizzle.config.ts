import { defineConfig } from "drizzle-kit";

/**
 * D1(SQLite) 스키마 → 마이그레이션 SQL 생성용.
 * `npm run db:generate` 로 migrations/*.sql 을 만들고,
 * `wrangler d1 migrations apply qr-pass --local|--remote` 로 적용한다.
 */
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./migrations",
});
