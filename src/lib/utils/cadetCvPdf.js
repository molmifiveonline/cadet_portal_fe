import { jsPDF } from 'jspdf';

const margin = 17;
const gutter = 10;
const lineHeight = 4.5;
const ink = '#182935';
const muted = '#4b5f6a';
const accent = '#16625d';

export function createCadetCvPdf({ name, cadetId, institute, sections, photo, photoUnavailable }) {
  const pdf = new jsPDF({ format: 'a4', unit: 'mm', compress: true, putOnlyUsedFonts: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const contentWidth = pageWidth - margin * 2;
  const columnWidth = (contentWidth - gutter) / 2;
  const bottom = pageHeight - 21;
  const displayName = name || 'Cadet';
  pdf.setProperties({ title: `${displayName} - Cadet CV` });

  const textStyle = (style, size, color) => {
    pdf.setFont('helvetica', style);
    pdf.setFontSize(size);
    pdf.setTextColor(color);
  };

  pdf.setFillColor(accent);
  pdf.rect(margin, 17, 9, 1.1, 'F');
  textStyle('bold', 10, accent);
  pdf.text('CADET CV', margin, 24);
  textStyle('bold', 23, ink);
  const photoWidth = 35;
  const photoHeight = 44;
  const photoLeft = pageWidth - margin - photoWidth;
  const photoTop = 17;
  const headingWidth = photoLeft - margin - gutter;
  const nameLines = pdf.splitTextToSize(displayName, headingWidth);
  pdf.text(nameLines, margin, 36);
  let y = 39 + (nameLines.length - 1) * 9;
  textStyle('normal', 10, muted);
  const subtitle = [cadetId && `Cadet ID ${cadetId}`, institute].filter(Boolean).join('  |  ');
  if (subtitle) {
    const subtitleLines = pdf.splitTextToSize(subtitle, headingWidth);
    pdf.text(subtitleLines, margin, y + 4);
    y += subtitleLines.length * 4.5 + 4;
  }

  pdf.setFillColor('#f0f5f4');
  pdf.rect(photoLeft, photoTop, photoWidth, photoHeight, 'F');
  if (photo) {
    const { width, height } = pdf.getImageProperties(photo);
    const scale = Math.min(photoWidth / width, photoHeight / height);
    const fittedWidth = width * scale;
    const fittedHeight = height * scale;
    pdf.addImage(photo, 'JPEG', photoLeft + (photoWidth - fittedWidth) / 2,
      photoTop + (photoHeight - fittedHeight) / 2, fittedWidth, fittedHeight);
  } else {
    const placeholder = photoUnavailable ? ['Profile photo', 'unavailable'] : ['No profile photo'];
    textStyle('normal', 8, muted);
    pdf.text(placeholder, photoLeft + photoWidth / 2, photoTop + 22, { align: 'center' });
  }
  y = Math.max(y + 6, photoTop + photoHeight + 9);

  const drawSection = (title) => {
    pdf.setFillColor('#eaf3f1');
    pdf.rect(margin, y, contentWidth, 7.5, 'F');
    textStyle('bold', 10, accent);
    pdf.text(title, margin + 3, y + 5.1);
    y += 12;
  };

  const newPage = () => {
    pdf.addPage();
    textStyle('bold', 10, ink);
    const pageName = pdf.splitTextToSize(displayName, contentWidth - 30);
    pdf.text(pageName, margin, 16);
    textStyle('normal', 8, muted);
    pdf.text('Cadet CV', pageWidth - margin, 16, { align: 'right' });
    y = 20 + pageName.length * 4.2;
  };

  for (const { title, fields } of sections) {
    if (y + 30 > bottom) newPage();
    drawSection(title);

    for (let index = 0; index < fields.length;) {
      const fullWidth = (fields[index].value?.length || 0) > 180;
      const nextFieldNeedsFullWidth = (fields[index + 1]?.value?.length || 0) > 180;
      const count = fullWidth || nextFieldNeedsFullWidth ? 1 : 2;
      const fieldWidth = fullWidth ? contentWidth : columnWidth;
      const pair = fields.slice(index, index + count).map(({ label, value }) => {
        textStyle('bold', 8.5, muted);
        const labelLines = pdf.splitTextToSize(label, fieldWidth);
        textStyle('normal', 10, ink);
        return { labelLines, valueLines: pdf.splitTextToSize(value || '-', fieldWidth) };
      });
      index += count;
      const labelHeight = Math.max(...pair.map(({ labelLines }) => labelLines.length)) * 3.7;
      const totalLines = Math.max(...pair.map(({ valueLines }) => valueLines.length));
      let offset = 0;
      while (offset < totalLines) {
        if (y + labelHeight + lineHeight + 4 > bottom) {
          newPage();
          drawSection(`${title} (continued)`);
        }
        const linesThatFit = Math.floor((bottom - y - labelHeight - 4) / lineHeight);
        const rowTop = y;
        const firstLine = offset;
        pair.forEach(({ labelLines, valueLines }, column) => {
          const lines = valueLines.slice(firstLine, firstLine + linesThatFit);
          if (!lines.length) return;
          const x = margin + column * (columnWidth + gutter);
          textStyle('bold', 8.5, muted);
          pdf.text(labelLines, x, rowTop + 2.7);
          textStyle('normal', 10, ink);
          lines.forEach((line, lineIndex) => pdf.text(line, x, rowTop + labelHeight + 3.1 + lineIndex * lineHeight));
        });
        const drawn = Math.min(linesThatFit, totalLines - offset);
        y += labelHeight + drawn * lineHeight + 4;
        offset += drawn;
      }
    }
    y += 3;
  }

  const pageCount = pdf.getNumberOfPages();
  for (let number = 1; number <= pageCount; number += 1) {
    pdf.setPage(number);
    pdf.setDrawColor('#cbd9d7');
    pdf.line(margin, pageHeight - 15, pageWidth - margin, pageHeight - 15);
    textStyle('normal', 8, muted);
    pdf.text(`${number} / ${pageCount}`, pageWidth - margin, pageHeight - 10, { align: 'right' });
  }
  return pdf;
}

export function downloadCadetCvPdf(profile) {
  const filename = [profile.cadetId, profile.name, 'CV']
    .filter(Boolean)
    .join(' - ')
    .replace(/[<>:"/\\|?*\p{Cc}]/gu, '_')
    .slice(0, 160);
  createCadetCvPdf(profile).save(`${filename}.pdf`);
}
