import { useFormatter } from "next-intl";
import { ElementType, ReactNode } from "react";
import {
  ChangeReference,
  ChangeSince,
} from "@/components/dashboard/changeSince";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utilities";

/**
 * A headline number with its change since the comparison snapshot, and
 * optional details below (e.g. a breakdown by category).
 */
const KpiCard = ({
  title,
  icon: Icon,
  value,
  previous,
  reference,
  children,
  className,
}: {
  title: string;
  icon: ElementType;
  value: number;
  previous: number | undefined;
  reference: ChangeReference | undefined;
  children?: ReactNode;
  className?: string;
}): ReactNode => {
  const format = useFormatter();

  return (
    <Card className={cn("h-full", className)}>
      <CardContent className="flex flex-col gap-4 p-6">
        <div className="flex items-start gap-4">
          <Icon className="h-9 w-9 shrink-0 p-1.5 text-primary" />
          <div className="min-w-0">
            <h2 className="text-sm text-muted-foreground">{title}</h2>
            <p className="text-3xl font-semibold tabular-nums">
              {format.number(value)}
            </p>
            <ChangeSince
              className="mt-1"
              current={value}
              previous={previous}
              reference={reference}
            />
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
};

export { KpiCard };
