import { ChatSession } from '../types/chat';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildMarkdownTranscript(session: ChatSession): string {
  const header = [
    `# ${session.title || 'Camellia AI Conversation'}`,
    ``,
    `- **Assistant:** Camellia AI (Assistant of M R S)`,
    `- **Exported:** ${new Date().toLocaleString()}`,
    `- **Messages:** ${session.messages.length}`,
    ``,
    `---`,
    ``,
  ].join('\n');

  const body = session.messages
    .map((m) => {
      const speaker = m.role === 'user' ? '## You' : '## Camellia AI';
      const meta = m.modelUsed ? ` _(${m.modelUsed})_` : '';
      const sourcesBlock =
        m.sources && m.sources.length > 0
          ? `\n\n**Sources:**\n${m.sources.map((s) => `- [${s.title}](${s.uri})`).join('\n')}`
          : '';
      return `${speaker}${meta}\n\n${m.text}${sourcesBlock}`;
    })
    .join('\n\n---\n\n');

  return `${header}${body}\n`;
}

export function exportSessionAsMarkdown(session: ChatSession): void {
  const md = buildMarkdownTranscript(session);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = (session.title || 'camellia-chat')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'camellia-chat';

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${safeName}.md`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a clean printable HTML transcript via hidden iframe print() (no window.open needed).
 */
export function exportSessionAsPdf(session: ChatSession): void {
  if (typeof document === 'undefined') return;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  const rowsHtml = session.messages
    .map((m) => {
      const isUser = m.role === 'user';
      const label = isUser ? 'You' : `Camellia AI${m.modelUsed ? ` · ${escapeHtml(m.modelUsed)}` : ''}`;
      const formattedText = escapeHtml(m.text).replace(/\n/g, '<br/>');
      const sourcesHtml =
        m.sources && m.sources.length > 0
          ? `<div style="margin-top:8px;font-size:11px;color:#475569;"><strong>Sources:</strong> ${m.sources
              .map((s) => `[${s.index}] ${escapeHtml(s.title)} (${escapeHtml(s.uri)})`)
              .join(' · ')}</div>`
          : '';
      return `
        <div style="margin-bottom:18px;padding:14px 16px;border-radius:10px;border:1px solid #e2e8f0;background:${
          isUser ? '#f8fafc' : '#ffffff'
        };break-inside:avoid;">
          <div style="font-size:12px;font-weight:700;color:${
            isUser ? '#334155' : '#be123c'
          };margin-bottom:6px;">${label}</div>
          <div style="font-size:13.5px;line-height:1.6;color:#0f172a;white-space:normal;word-break:break-word;">${formattedText}</div>
          ${sourcesHtml}
        </div>
      `;
    })
    .join('');

  doc.open();
  doc.write(`<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(session.title || 'Camellia AI Chat Export')}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif; margin: 28px; color: #0f172a; }
        @page { margin: 16mm; }
      </style>
    </head>
    <body>
      <div style="border-bottom:2px solid #e11d48;padding-bottom:12px;margin-bottom:20px;">
        <h1 style="margin:0 0 4px;font-size:20px;">${escapeHtml(session.title || 'Camellia AI Conversation')}</h1>
        <div style="font-size:12px;color:#64748b;">Camellia AI — Assistant of M R S · Exported ${escapeHtml(new Date().toLocaleString())}</div>
      </div>
      ${rowsHtml}
    </body>
  </html>`);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 250);
}
