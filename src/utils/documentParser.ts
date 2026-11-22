import { MessageAttachment } from '../types/chat';

const TEXT_EXTENSIONS =
  /\.(txt|md|markdown|json|csv|tsv|js|jsx|ts|tsx|py|html|css|scss|sql|xml|yaml|yml|sh|bash|log|ini|toml)$/i;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read text from "${file.name}".`));
    reader.readAsText(file);
  });
}

async function extractPdfTextInBrowser(file: File): Promise<string> {
  const [{ getDocument, GlobalWorkerOptions }, workerUrlModule] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrlModule.default;

  const buffer = await file.arrayBuffer();
  const loadingTask = getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const maxPages = Math.min(pdf.numPages, 40);
  const pageTexts: string[] = [];
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item: any) => (typeof item?.str === 'string' ? item.str : ''))
      .filter(Boolean);
    if (strings.length > 0) {
      pageTexts.push(`--- Page ${i} ---\n${strings.join(' ')}`);
    }
  }
  if (pdf.numPages > maxPages) {
    pageTexts.push(`\n[Extracted first ${maxPages} of ${pdf.numPages} pages]`);
  }
  return pageTexts.join('\n\n').trim();
}

async function extractDocxTextInBrowser(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return (result.value || '').trim();
}

export async function processUploadedFile(file: File): Promise<MessageAttachment> {
  const maxBytes = 15 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(`"${file.name}" exceeds the 15MB file size limit.`);
  }

  const lowerName = file.name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  if (mime.startsWith('image/')) {
    const data = await readAsDataUrl(file);
    return {
      id,
      name: file.name,
      type: mime,
      size: file.size,
      data,
    };
  }

  if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
    let extracted = '';
    try {
      extracted = await extractPdfTextInBrowser(file);
    } catch {
      extracted = '';
    }

    // If PDF has selectable text, pass textContent (works across all models!).
    // Also attach data URL when <= 6MB so Gemini native PDF vision can read scanned pages too.
    const data = file.size <= 6 * 1024 * 1024 ? await readAsDataUrl(file) : '';
    return {
      id,
      name: file.name,
      type: 'application/pdf',
      size: file.size,
      data,
      textContent: extracted || undefined,
    };
  }

  if (
    lowerName.endsWith('.docx') ||
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const extracted = await extractDocxTextInBrowser(file);
    if (!extracted) {
      throw new Error(`Could not extract readable text from "${file.name}".`);
    }
    return {
      id,
      name: file.name,
      type: mime || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: file.size,
      data: '',
      textContent: extracted,
    };
  }

  const isTextLike =
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'text/csv' ||
    TEXT_EXTENSIONS.test(file.name);

  if (isTextLike) {
    const textContent = await readAsText(file);
    return {
      id,
      name: file.name,
      type: mime || 'text/plain',
      size: file.size,
      data: '',
      textContent,
    };
  }

  const data = await readAsDataUrl(file);
  return {
    id,
    name: file.name,
    type: mime || 'application/octet-stream',
    size: file.size,
    data,
  };
}
