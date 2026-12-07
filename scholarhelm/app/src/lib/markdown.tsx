// A tiny, safe renderer for the privacy notice and help text: paragraphs,
// **bold** and "- " lists only. It never inserts HTML, so text from the
// database cannot run code in the page.
import type { ReactNode } from 'react';

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  parts.forEach((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      out.push(<strong key={`${keyBase}-${i}`}>{part.slice(2, -2)}</strong>);
    } else if (part) {
      out.push(part);
    }
  });
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks = text.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return (
    <div className="space-y-4">
      {blocks.map((block, b) => {
        const lines = block.split('\n');
        if (lines.every((l) => /^\s*- /.test(l))) {
          return (
            <ul key={b} className="list-disc space-y-1 pl-6">
              {lines.map((l, i) => (
                <li key={i}>{inline(l.replace(/^\s*- /, ''), `${b}-${i}`)}</li>
              ))}
            </ul>
          );
        }
        return <p key={b}>{inline(lines.join(' '), String(b))}</p>;
      })}
    </div>
  );
}
