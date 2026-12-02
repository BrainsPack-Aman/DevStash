const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace";

export interface EmailContent {
  /** The inbox preview line. Not shown in the body. */
  preheader: string;
  heading: string;
  intro: string;
  /** A button that opens `href`. Its link is also printed under it as a fallback. */
  action?: { label: string; href: string };
  /** A short code to type in, shown in a box. */
  code?: string;
  /** Small print under the main content, one paragraph per entry. */
  notes: string[];
}

/** Escapes text for HTML content and double-quoted attributes. */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/**
 * Renders the shared DevStash email layout as HTML and plain text from the same
 * content, so the two versions cannot drift. Table based with inline styles,
 * because that is what mail clients render reliably. Everything is escaped here,
 * so callers pass plain text.
 */
export function renderEmail(content: EmailContent): { html: string; text: string } {
  const { preheader, heading, intro, action, code, notes } = content;

  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
          <tr><td style="border-radius:8px;background:#18181b">
            <a href="${escapeHtml(action.href)}" style="display:inline-block;padding:13px 28px;font-family:${FONT};font-size:16px;font-weight:600;line-height:1;color:#ffffff;text-decoration:none;border-radius:8px">${escapeHtml(action.label)}</a>
          </td></tr>
        </table>
        <p style="margin:0 0 4px;font-size:13px;line-height:1.5;color:#71717a">Or paste this link into your browser:</p>
        <p style="margin:0;font-size:13px;line-height:1.5;word-break:break-all"><a href="${escapeHtml(action.href)}" style="color:#52525b">${escapeHtml(action.href)}</a></p>`
    : "";

  const codeBox = code
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0">
          <tr><td style="padding:14px 24px;border:1px solid #e4e4e7;border-radius:8px;background:#f4f4f5;font-family:${MONO};font-size:32px;font-weight:700;letter-spacing:8px;color:#18181b">${escapeHtml(code)}</td></tr>
        </table>`
    : "";

  const noteHtml = notes
    .map(
      (note) =>
        `<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#71717a">${escapeHtml(note)}</p>`,
    )
    .join("\n          ");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f5">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5">
  <tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
      <tr><td align="center" style="padding:0 0 20px;font-family:${FONT};font-size:20px;font-weight:700;color:#18181b">
        <span style="font-family:${MONO};color:#71717a">{ }</span> DevStash
      </td></tr>
      <tr><td style="padding:32px;background:#ffffff;border:1px solid #e4e4e7;border-radius:12px;font-family:${FONT};color:#18181b">
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:#18181b">${escapeHtml(heading)}</h1>
        <p style="margin:0;font-size:16px;line-height:1.6;color:#3f3f46">${escapeHtml(intro)}</p>
        ${button}${codeBox}
        <hr style="margin:24px 0 16px;border:0;border-top:1px solid #e4e4e7">
        ${noteHtml}
      </td></tr>
      <tr><td align="center" style="padding:20px 16px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:#a1a1aa">
        Sent by DevStash. You received this because this address was used on DevStash.
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [intro, action?.href, code, notes.join(" ")]
    .filter((part): part is string => Boolean(part))
    .join("\n\n");

  return { html, text };
}
