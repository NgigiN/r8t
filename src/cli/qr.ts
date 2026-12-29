import { create } from "qrcode/lib/core/qrcode.js";
import { render } from "qrcode/lib/renderer/utf8.js";

/**
 * `text` as a QR code for a terminal. It takes the library's own pieces: its
 * front door also loads an image writer, which the one-file bundle cannot.
 */
export function qrCode(text: string): string {
  // Black on white whatever the terminal's colours: some cameras refuse a code with the two swapped.
  const lines = render(create(text, {}), {}).split("\n");
  return lines.map((line) => `\x1b[30;107m${line}\x1b[0m`).join("\n");
}
