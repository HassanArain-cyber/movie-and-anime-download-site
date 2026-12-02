import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

export const runtime = "nodejs";
export const dynamic = "force-static";

/**
 * Browsers and crawlers still request /favicon.ico even when the layout
 * advertises a PNG icon. Serve the existing Vault artwork as a real ICO
 * (48x48 PNG inside an ICO container), without touching app branding.
 */
export async function GET() {
  const source = await readFile(join(process.cwd(), "public", "icons", "anime_tracker_app_icon.png"));
  const png = await sharp(source)
    .resize(48, 48, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  // ICO file header (6 bytes) + one image directory entry (16 bytes).
  const ico = Buffer.alloc(22 + png.length);
  ico.writeUInt16LE(1, 2); // ICO type
  ico.writeUInt16LE(1, 4); // One image
  ico.writeUInt8(48, 6);
  ico.writeUInt8(48, 7);
  ico.writeUInt16LE(1, 10); // One color plane
  ico.writeUInt16LE(32, 12); // 32-bit image
  ico.writeUInt32LE(png.length, 14);
  ico.writeUInt32LE(22, 18); // Image data offset
  png.copy(ico, 22);

  return new Response(new Uint8Array(ico).buffer, {
    headers: {
      "Content-Type": "image/x-icon",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
