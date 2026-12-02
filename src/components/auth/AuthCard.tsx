import Link from "next/link";

interface AuthCardProps {
  title: string;
  description?: string;
  // The line under the form that links to the other auth page.
  switchPrompt: string;
  switchHref: string;
  switchLabel: string;
  children: React.ReactNode;
}

export default function AuthCard({
  title,
  description,
  switchPrompt,
  switchHref,
  switchLabel,
  children,
}: AuthCardProps) {
  return (
    <div className="w-full max-w-sm space-y-(--auth-gap) rounded-3xl border border-edge bg-card px-6 py-(--auth-pad) text-card-foreground shadow-chunky [--chunk:7px] sm:px-8 shortest:sm:max-w-lg">
      <div className="space-y-1.5 text-center">
        <h1 className="heading text-2xl shortest:text-xl">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground short-phone:hidden shortest:hidden">
            {description}
          </p>
        )}
      </div>
      {children}
      <p className="text-center text-sm text-muted-foreground">
        {switchPrompt}{" "}
        <Link href={switchHref} className="font-medium text-foreground underline underline-offset-4">
          {switchLabel}
        </Link>
      </p>
    </div>
  );
}
