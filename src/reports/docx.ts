import { AlignmentType, BorderStyle, Document, Footer, HeadingLevel, ImageRun, Packer, PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import type { RSection } from './content';

const cell = (text: string, head = false) =>
  new TableCell({
    children: [new Paragraph({ children: [new TextRun({ text, bold: head, size: 17, color: head ? 'FFFFFF' : '1C2430' })] })],
    shading: head ? { type: ShadingType.CLEAR, color: 'auto', fill: '0F5C8C' } : undefined,
    margins: { top: 40, bottom: 40, left: 60, right: 60 },
  });

export async function renderDocx(rep: { title: string; subtitle: string; meta: string[]; sections: RSection[] }, images: Record<string, { png: Blob; width: number; height: number }>): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];
  children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: rep.title })] }));
  children.push(new Paragraph({ children: [new TextRun({ text: rep.subtitle, size: 26, color: '4A5566' })] }));
  for (const m of rep.meta) children.push(new Paragraph({ children: [new TextRun({ text: m, size: 18, color: '6B7686' })] }));
  for (const [si, s] of rep.sections.entries()) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: si === 0, children: [new TextRun(`${si + 1}. ${s.title}`)] }));
    for (const p of s.paras) children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: p, size: 20 })] }));
    for (const b of s.bullets ?? []) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun({ text: b, size: 20 })] }));
    if (s.image && images[s.image]) {
      const im = images[s.image];
      const w = 600;
      const h = Math.min(800, (im.height / im.width) * w);
      children.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type: 'png', data: await im.png.arrayBuffer(), transformation: { width: (im.width / im.height) * h > w ? w : (im.width / im.height) * h, height: h } })] }));
    }
    for (const t of s.tables) {
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: { top: { style: BorderStyle.SINGLE, size: 2, color: 'C5CCD5' }, bottom: { style: BorderStyle.SINGLE, size: 2, color: 'C5CCD5' }, left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }, insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'DFE3E8' }, insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' } },
          rows: [new TableRow({ tableHeader: true, children: t.head.map((h) => cell(h, true)) }), ...t.rows.map((r) => new TableRow({ children: r.map((c) => cell(String(c))) }))],
        }),
      );
      children.push(new Paragraph({ text: '' }));
    }
  }
  const doc = new Document({
    creator: 'Oman Project Feasibility Calculator',
    title: rep.title,
    description: rep.subtitle,
    styles: { default: { document: { run: { font: 'Calibri' } } } },
    sections: [
      {
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Preliminary assessment – not an investment guarantee or approved engineering design. Page ', size: 16, color: '6B7686' }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '6B7686' })] })] }) },
        children,
      },
    ],
  });
  return await Packer.toBlob(doc);
}
