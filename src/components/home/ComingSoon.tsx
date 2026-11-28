// Marks something that isn't built yet.
export default function ComingSoon({ children }: { children?: React.ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm">
      <span className="rounded-md bg-foreground px-2 py-0.5 text-xs font-semibold text-background">
        Coming soon
      </span>
      {children}
    </p>
  );
}
