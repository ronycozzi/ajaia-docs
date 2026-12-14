import { describe, expect, it } from 'vitest';
import { fileToHtml, textToHtml, titleFromFilename } from '@/lib/importer';

describe('file import', () => {
  it('turns plain text into escaped paragraphs', () => {
    expect(textToHtml('Hello <world>\n\nSecond line\nwrapped')).toBe('<p>Hello &lt;world&gt;</p><p>Second line<br>wrapped</p>');
  });
  it('converts markdown formatting and strips scripts', async () => {
    const html = await fileToHtml('notes.md', Buffer.from('# Title\n\n- **bold** item\n\n<script>alert(1)</script>'));
    expect(html).toContain('<h1>Title</h1>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).not.toContain('<script');
  });
  it('rejects unsupported and empty files', async () => {
    await expect(fileToHtml('image.png', Buffer.from('x'))).rejects.toThrow(/Unsupported/);
    await expect(fileToHtml('empty.txt', Buffer.alloc(0))).rejects.toThrow(/empty/);
  });
  it('derives a readable title', () => {
    expect(titleFromFilename('meeting_notes-2026.docx')).toBe('meeting notes 2026');
  });
});
