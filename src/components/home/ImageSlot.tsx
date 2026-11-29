import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import Image from "next/image";
import { ImageIcon } from "lucide-react";

import { findHomeImage, HOME_IMAGES, isThemedSvg, type HomeImageName } from "@/lib/home-images";

const filePath = (file: string) => path.join(process.cwd(), "public", "home", file);

const fileExists = (file: string) => existsSync(filePath(file));

// The markup of a themed SVG, or null for a picture shown as an ordinary image.
function readThemedSvg(src: string | null) {
  if (!src?.endsWith(".svg")) return null;
  const markup = readFileSync(filePath(path.basename(src)), "utf8");
  return isThemedSvg(markup) ? markup : null;
}

interface ImageSlotProps {
  name: HomeImageName;
  // Set for the image visible as the page opens.
  preload?: boolean;
}

// The picture for a home page slot, or a placeholder naming the file to add.
export default function ImageSlot({ name, preload = false }: ImageSlotProps) {
  const { width, height } = HOME_IMAGES[name];
  const src = findHomeImage(name, fileExists);
  const themedSvg = readThemedSvg(src);

  return (
    <div className="relative w-full" style={{ aspectRatio: `${width} / ${height}` }}>
      {themedSvg ? (
        <div
          aria-hidden
          className="size-full *:size-full"
          dangerouslySetInnerHTML={{ __html: themedSvg }}
        />
      ) : src ? (
        <Image
          src={src}
          alt=""
          fill
          preload={preload}
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-contain"
        />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-foreground/30 bg-highlight/20 p-4 text-center">
          <ImageIcon aria-hidden className="size-8" />
          <p className="font-mono text-sm font-medium break-all">public/home/{name}.png</p>
          <p className="text-xs">
            {width} × {height}
          </p>
        </div>
      )}
    </div>
  );
}
