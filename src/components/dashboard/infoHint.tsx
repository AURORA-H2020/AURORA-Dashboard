import { Info } from "lucide-react";
import { ReactNode } from "react";
import { cn } from "@/lib/utilities";

/** A short explanation in small muted text with an info icon. */
const InfoHint = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}): ReactNode => (
  <p
    className={cn(
      "flex items-start gap-2 text-sm text-muted-foreground",
      className,
    )}
  >
    <Info className="mt-0.5 h-4 w-4 shrink-0" />
    <span>{children}</span>
  </p>
);

export { InfoHint };
