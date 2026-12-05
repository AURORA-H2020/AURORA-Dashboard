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
 *
 * @param props.value - The headline number, or undefined if the snapshot
 *   does not have it (only the title and the details are shown).
 * @param props.valueLabel - Says what the number counts, below it.
 */
const KpiCard = ({
  title,
  icon: Icon,
  value,
  valueLabel,
  previous,
  reference,
  children,
  className,
}: {
  title: string;
  icon: ElementType;
  value: number | undefined;
  valueLabel?: ReactNode;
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
            {value !== undefined && (
              <>
                <p className="text-3xl font-semibold tabular-nums">
                  {format.number(value)}
                </p>
                {valueLabel && <p className="text-sm">{valueLabel}</p>}
                <ChangeSince
                  className="mt-1"
                  current={value}
                  previous={previous}
                  reference={reference}
                />
              </>
            )}
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
};

export { KpiCard };
