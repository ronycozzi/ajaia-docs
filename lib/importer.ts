import { badRequest } from './errors';

export const SUPPORTED_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function textToHtml(text: string): string {
  const paragraphs = text.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length === 0) return '<p></p>';
  return paragraphs.map((p) => `<p>${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
}

/**
 * Defensive clean-up of imported HTML. The editor (TipTap) only keeps nodes in its
 * schema when the document is loaded, but we also strip active content before storing.
 */
export function stripActiveContent(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}

export function titleFromFilename(name: string): string {
  const base = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return (base || 'Imported document').slice(0, 200);
}

export async function fileToHtml(filename: string, data: Buffer): Promise<string> {
  const ext = (filename.match(/\.[^.]+$/)?.[0] ?? '').toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(ext as (typeof SUPPORTED_EXTENSIONS)[number])) {
    throw badRequest(`Unsupported file type "${ext || 'none'}". Supported: ${SUPPORTED_EXTENSIONS.join(', ')}`);
  }
  if (data.byteLength === 0) throw badRequest('The file is empty');
  if (data.byteLength > MAX_UPLOAD_BYTES) throw badRequest('File is too large (max 2 MB)');

  if (ext === '.txt') return textToHtml(data.toString('utf8'));
  if (ext === '.md') {
    const { marked } = await import('marked');
    return stripActiveContent(await marked.parse(data.toString('utf8')));
  }
  const mammoth = await import('mammoth');
  try {
    const result = await mammoth.convertToHtml({ buffer: data });
    return stripActiveContent(result.value || '<p></p>');
  } catch {
    throw badRequest('Could not read this .docx file');
  }
}
