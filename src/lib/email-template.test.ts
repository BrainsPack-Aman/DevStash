import { describe, expect, it } from "vitest";

import { escapeHtml, renderEmail } from "@/lib/email-template";

const base = {
  preheader: "Preview line",
  heading: "A heading",
  intro: "An intro.",
  notes: ["First note.", "Second note."],
};

describe("escapeHtml", () => {
  it("escapes markup and quotes", () => {
    expect(escapeHtml(`<a href="x">&</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  });
});

describe("renderEmail", () => {
  it("renders the preheader, heading, intro and notes in the HTML", () => {
    const { html } = renderEmail(base);

    expect(html).toContain("Preview line");
    expect(html).toContain("A heading");
    expect(html).toContain("An intro.");
    expect(html).toContain("First note.");
    expect(html).toContain("Second note.");
    expect(html).not.toContain("<a href=");
  });

  it("shows the button and the pasted-link fallback, escaped, for an action", () => {
    const href = "https://example.com/go?token=abc&x=1";
    const { html, text } = renderEmail({ ...base, action: { label: "Go", href } });

    expect(html).toContain('href="https://example.com/go?token=abc&amp;x=1"');
    expect(html).toContain(">Go</a>");
    expect(html).toContain("Or paste this link");
    expect(text).toContain(href);
  });

  it("shows a code in both versions", () => {
    const { html, text } = renderEmail({ ...base, code: "004217" });

    expect(html).toContain("004217");
    expect(text).toContain("004217");
  });

  it("escapes HTML in the content", () => {
    const { html } = renderEmail({ ...base, heading: "<script>alert(1)</script>" });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("builds a plain-text version from the same content", () => {
    const { text } = renderEmail(base);

    expect(text).toBe("An intro.\n\nFirst note. Second note.");
  });
});
