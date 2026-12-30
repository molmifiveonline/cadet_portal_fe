export async function createInterviewNotesPdf(templateBytes, inkPages) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.load(templateBytes);
  const templatePage = pdf.getPage(0);
  const { width, height } = templatePage.getSize();

  for (const [index, ink] of inkPages.entries()) {
    const page = index === 0 ? templatePage : pdf.addPage([width, height]);
    if (ink) {
      const image = await pdf.embedPng(ink);
      page.drawImage(image, { x: 0, y: 0, width, height });
    }
  }

  return pdf.save();
}
