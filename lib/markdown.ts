/** Small HTML → Markdown converter for the editor's limited schema (export feature). */
export function htmlToMarkdown(html: string): string {
  const decode = (s: string) => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  const inline = (s: string) => decode(s
    .replace(/<br\s*\/?>(?!$)/gi, '  \n')
    .replace(/<(strong|b)>(.*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)>(.*?)<\/\1>/gi, '*$2*')
    .replace(/<(s|del|strike)>(.*?)<\/\1>/gi, '~~$2~~')
    .replace(/<code>(.*?)<\/code>/gi, '`$1`')
    .replace(/<a [^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '[$2]($1)')
    .replace(/<[^>]+>/g, ''));
  let out = html
    .replace(/<h([1-6])[^>]*>(.*?)<\/h\1>/gi, (_, l, t) => `\n${'#'.repeat(Number(l))} ${inline(t)}\n`)
    .replace(/<hr\s*\/?>/gi, '\n---\n')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t) => `\n${inline(t.replace(/<\/p>\s*<p>/g, '\n')).split('\n').map((l: string) => `> ${l}`).join('\n')}\n`)
    .replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, t) => {
      let i = 0;
      return `\n${t.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m: string, li: string) => `${++i}. ${inline(li).trim()}\n`)}`;
    })
    .replace(/<ul[^>]*>([\s\S]*?)<\/ul>/gi, (_, t) => `\n${t.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_m: string, li: string) => `- ${inline(li).trim()}\n`)}`)
    .replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, (_, t) => `\n${inline(t)}\n`);
  out = inline(out);
  return out.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
