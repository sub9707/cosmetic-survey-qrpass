import { EVENT } from "@/lib/data/event";
import type { EventDetail } from "@/types/event";

/**
 * 행사 조회 진입점. 단일 행사라 설정 객체를 그대로 반환한다.
 * (여러 행사가 생기면 여기서 D1 조회로 교체 — 호출부는 변경 불필요)
 */
export async function getEventBySlug(slug: string): Promise<EventDetail | null> {
  if (slug === EVENT.slug) return EVENT;
  return null;
}

export function getEventById(id: string): EventDetail | null {
  return id === EVENT.id ? EVENT : null;
}
