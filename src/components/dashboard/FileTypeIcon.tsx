import { File, FileCode, FileJson, FileSpreadsheet, FileText, type LucideIcon } from "lucide-react";

import { fileIconName, type FileIconName } from "@/lib/file-icons";

const ICONS: Record<FileIconName, LucideIcon> = { FileText, FileJson, FileSpreadsheet, FileCode, File };

/** The icon of a file, chosen by its extension. */
export default function FileTypeIcon({ format, className }: { format: string | null | undefined; className?: string }) {
  const Icon = ICONS[fileIconName(format)];
  return <Icon className={className} aria-hidden />;
}
