import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sample.pdf');

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.HelveticaBold);
for (const [i, title] of ['Floor Plan', 'Elevations'].entries()) {
  const page = doc.addPage([792, 612]);
  page.drawText(`${title} (page ${i + 1})`, { x: 60, y: 540, size: 36, font, color: rgb(0.2, 0.2, 0.4) });
  page.drawRectangle({ x: 60, y: 80, width: 672, height: 420, borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 2 });
}
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, await doc.save());
console.log(`wrote ${out}`);
