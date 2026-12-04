import { describe, expect, it } from "vitest";

import { fileIconName } from "@/lib/file-icons";

describe("fileIconName", () => {
  it("picks an icon by extension, ignoring case and a leading dot", () => {
    expect(fileIconName("json")).toBe("FileJson");
    expect(fileIconName("CSV")).toBe("FileSpreadsheet");
    expect(fileIconName(".yml")).toBe("FileCode");
    expect(fileIconName("pdf")).toBe("FileText");
  });
  it("falls back to a plain file icon", () => {
    expect(fileIconName("zip")).toBe("File");
    expect(fileIconName(null)).toBe("File");
    expect(fileIconName("")).toBe("File");
  });
});
