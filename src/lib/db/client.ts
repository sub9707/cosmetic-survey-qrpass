import { drizzle } from "drizzle-orm/d1";
import { schema } from "@/lib/db/schema";

/** 요청마다 D1 바인딩으로 drizzle 인스턴스를 만든다. */
export function getDb(d1: D1Database) {
  return drizzle(d1, { schema });
}

export type Db = ReturnType<typeof getDb>;
