export type FileIconName = "FileText" | "FileJson" | "FileSpreadsheet" | "FileCode" | "File";

const ICONS: Record<string, FileIconName> = {
  pdf: "FileText",
  txt: "FileText",
  md: "FileText",
  json: "FileJson",
  csv: "FileSpreadsheet",
  yaml: "FileCode",
  yml: "FileCode",
  xml: "FileCode",
  toml: "FileCode",
  ini: "FileCode",
};

/** The Lucide icon for a file, chosen by its extension (any case, with or without a dot). */
export function fileIconName(extension: string | null | undefined): FileIconName {
  const key = (extension ?? "").replace(/^\./, "").toLowerCase();
  return ICONS[key] ?? "File";
}
