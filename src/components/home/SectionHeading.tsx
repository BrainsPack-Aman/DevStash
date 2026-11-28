// A section title on a block of accent color, with a short note beside it.
export default function SectionHeading({ title, note }: { title: string; note: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center md:flex-row md:gap-8 md:text-left">
      <h2 className="heading shrink-0 rounded-lg bg-highlight px-3 text-3xl text-highlight-foreground md:text-4xl">
        {title}
      </h2>
      <p className="max-w-xl text-muted-foreground">{note}</p>
    </div>
  );
}
