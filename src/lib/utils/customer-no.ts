/** 고객번호: 참가자 UUID 앞 4자리를 대문자로 */
export function customerNoFromId(participantId: string): string {
  return participantId.replace(/-/g, "").slice(0, 4).toUpperCase();
}
