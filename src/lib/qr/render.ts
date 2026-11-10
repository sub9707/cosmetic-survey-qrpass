import QRCode from "qrcode";

/** QR 을 SVG data URI 로 렌더한다. Workers 에서 쓸 수 없는 PNG 렌더러는 피한다. */
export async function renderQrDataUri(token: string): Promise<string> {
  const svg = await QRCode.toString(token, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
  });
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}
