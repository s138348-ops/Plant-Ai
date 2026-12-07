import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { blobToDataUrl } from '../lib/diagramExport';
import type { RSection } from './content';

// jsPDF's standard fonts only cover WinAnsi; map the few symbols we use to ASCII equivalents.
export const pdfText = (s: string) =>
  s
    .replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/₂/g, '2').replace(/Δ/g, 'd').replace(/→/g, '->').replace(/←/g, '<-').replace(/…/g, '...').replace(/−/g, '-').replace(/·/g, '-').replace(/Σ/g, 'Sum').replace(/≈/g, '~').replace(/⌈|⌉/g, '').replace(/[^\u0000-ÿ–—‘’“”•€]/g, '');

export async function renderPdf(rep: { title: string; subtitle: string; meta: string[]; sections: RSection[] }, images: Record<string, { png: Blob; width: number; height: number }>): Promise<Blob> {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const accent: [number, number, number] = [15, 92, 140];

  // Cover
  doc.setFillColor(...accent);
  doc.rect(0, 0, W, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(28, 36, 48);
  doc.text(doc.splitTextToSize(pdfText(rep.title), W - 2 * M), M, 170);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(74, 85, 102);
  doc.text(doc.splitTextToSize(pdfText(rep.subtitle), W - 2 * M), M, 215);
  doc.setFontSize(10);
  rep.meta.forEach((m, k) => doc.text(pdfText(m), M, 270 + k * 16));
  doc.setFontSize(9);
  doc.text('Oman Project Feasibility Calculator – SQU CHPE5412 Plant & Process Design', M, H - 40);

  let y = 0;
  const newPage = () => {
    doc.addPage();
    y = M;
  };
  const ensure = (h: number) => {
    if (y + h > H - M) newPage();
  };
  const para = (t: string, size = 10) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(28, 36, 48);
    const lines = doc.splitTextToSize(pdfText(t), W - 2 * M);
    for (const ln of lines) {
      ensure(14);
      doc.text(ln, M, y);
      y += 13.5;
    }
    y += 5;
  };

  for (const [si, s] of rep.sections.entries()) {
    newPage();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...accent);
    doc.text(pdfText(`${si + 1}. ${s.title}`), M, y);
    y += 24;
    for (const p of s.paras) para(p);
    if (s.bullets?.length) for (const b of s.bullets) para(`• ${b}`);
    if (s.image && images[s.image]) {
      const im = images[s.image];
      const w = W - 2 * M;
      const h = Math.min((im.height / im.width) * w, H - 2 * M - 20);
      const ww = (im.width / im.height) * h;
      ensure(h + 10);
      doc.addImage(await blobToDataUrl(im.png), 'PNG', M, y, Math.min(w, ww), h);
      y += h + 12;
    }
    for (const t of s.tables) {
      ensure(40);
      autoTable(doc, {
        startY: y,
        head: [t.head.map(pdfText)],
        body: t.rows.map((r) => r.map((c) => pdfText(String(c)))),
        margin: { left: M, right: M },
        styles: { fontSize: t.head.length > 6 ? 7 : 8.5, cellPadding: 3, overflow: 'linebreak' },
        headStyles: { fillColor: accent, textColor: 255 },
        alternateRowStyles: { fillColor: [246, 247, 249] },
      });
      y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 14;
    }
  }
  // Footer with page numbers and disclaimer
  const n = doc.getNumberOfPages();
  for (let p = 2; p <= n; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(107, 118, 134);
    doc.text(pdfText(`${rep.title} – preliminary assessment, not an investment guarantee`), M, H - 22);
    doc.text(`${p} / ${n}`, W - M, H - 22, { align: 'right' });
  }
  return doc.output('blob');
}
