/**
 * Picture of the first page of a PDF, drawn in the browser (editor only). A certificate uploaded
 * as a PDF is shown on the site through this picture; the PDF itself opens from the viewer.
 */

const MAX_SIDE = 2400;

export const isPdf = (file: File) => file.type === "application/pdf" || /\.pdf$/i.test(file.name);

export async function pdfFirstPage(file: File): Promise<File> {
  const pdfjs = await import("pdfjs-dist");
  // Run pdf.js in this thread: one page is quick, and no separate worker file has to be served.
  const g = globalThis as { pdfjsWorker?: unknown };
  g.pdfjsWorker ??= await import("pdfjs-dist/build/pdf.worker.min.mjs");

  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  let doc: Awaited<typeof task.promise>;
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy();
    const locked = (e as Error).name === "PasswordException";
    throw new Error(
      locked ? "PDF защищён паролем — сохраните его без пароля." : "Не удалось открыть PDF. Проверьте файл.",
    );
  }
  try {
    const page = await doc.getPage(1);
    const unscaled = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(4, MAX_SIDE / Math.max(unscaled.width, unscaled.height)) });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (!blob) throw new Error("Не удалось нарисовать страницу PDF.");
    return new File([blob], `${file.name.replace(/\.pdf$/i, "") || "certificate"}.png`, { type: "image/png" });
  } finally {
    await task.destroy();
  }
}
