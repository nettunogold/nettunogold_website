import { cn } from "@/lib/utils";

// Titolo di una sezione del pannello.
export function PageHeader({
  title,
  subtitle,
  className,
}: {
  title: string;
  subtitle?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-1.5 lg:mb-8", className)}>
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
      {subtitle && <p className="text-sm leading-relaxed text-muted">{subtitle}</p>}
    </header>
  );
}
