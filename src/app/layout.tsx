import type { Metadata } from "next";
import { FONT_VARIABLES } from "./fonts";
import "./globals.css";
import ThemeIcon from "@/components/ThemeIcon";
import { Toaster } from "@/components/ui/sonner";
import { DEFAULT_THEME_ID, THEME_INIT_SCRIPT } from "@/lib/theme";
import { ITEM_TOASTER_ID } from "@/lib/toaster";

export const metadata: Metadata = {
  title: "DevStash",
  description: "One fast, searchable, AI-enhanced hub for all your dev knowledge and resources.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-theme={DEFAULT_THEME_ID}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${FONT_VARIABLES} dark h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeIcon />
        {children}
        <Toaster />
        <Toaster id={ITEM_TOASTER_ID} position="top-center" />
      </body>
    </html>
  );
}
