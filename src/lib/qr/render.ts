import QRCode from "qrcode";

/**
 * QR을 SVG로 렌더해 data URI로 돌려준다. (Workers 런타임 — PNG 경로의 pngjs/node:zlib 회피)
 * 토큰만 있으면 언제든 동일하게 재생성되므로 별도 저장이 필요 없다.
 */
export async function renderQrDataUri(token: string): Promise<string> {
  const svg = await QRCode.toString(token, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
  });
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
