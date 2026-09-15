import { drizzle } from "drizzle-orm/d1";
import { schema } from "@/lib/db/schema";

/** 요청마다 `env.DB` 바인딩으로 drizzle 인스턴스를 만든다 (Workers엔 커넥션 풀/모듈 전역 없음). */
export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof getDb>;
