import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '@/lib/markdown';

describe('markdown export', () => {
  it('converts the editor schema to markdown', () => {
    const md = htmlToMarkdown('<h1>Plan</h1><p><strong>Ship</strong> it &amp; <em>fast</em></p><ul><li><p>one</p></li><li><p>two</p></li></ul><ol><li><p>a</p></li></ol>');
    expect(md).toBe('# Plan\n\n**Ship** it & *fast*\n\n- one\n- two\n\n1. a\n');
  });
});
