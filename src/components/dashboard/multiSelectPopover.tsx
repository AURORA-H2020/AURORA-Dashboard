"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utilities";

export interface MultiSelectOption {
  value: string;
  label: string;
  /** Shown right-aligned and muted, e.g. a user count. */
  hint?: string;
  color?: string;
}

/** Plain substring search on the option labels (cmdk's default is fuzzy). */
const filterByLabel = (
  value: string,
  search: string,
  keywords?: string[],
): number => {
  const text = (keywords?.join(" ") ?? value).toLocaleLowerCase();
  return text.includes(search.trim().toLocaleLowerCase()) ? 1 : 0;
};

/**
 * A compact multi-select: a button that opens a searchable checklist.
 *
 * An empty selection means the "reset" option (e.g. "All countries"), shown
 * as the first row. Picking an option adds it to the selection; removing the
 * last one goes back to the reset option.
 */
const MultiSelectPopover = ({
  options,
  selected,
  onChange,
  triggerLabel,
  listLabel,
  resetLabel,
  searchPlaceholder,
  emptyText,
  icon,
  className,
}: {
  options: MultiSelectOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  triggerLabel: string;
  /** Accessible name of the list, e.g. "Countries". */
  listLabel: string;
  resetLabel: string;
  searchPlaceholder: string;
  emptyText: string;
  icon?: ReactNode;
  className?: string;
}): ReactNode => {
  const [open, setOpen] = useState(false);

  const toggle = (value: string) => {
    onChange(
      selected.includes(value)
        ? selected.filter((e) => e !== value)
        : [...selected, value],
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "h-auto min-h-10 justify-between gap-2 whitespace-normal py-2 text-left font-normal",
            className,
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {icon}
            <span>{triggerLabel}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command filter={filterByLabel} label={searchPlaceholder}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList label={listLabel} aria-multiselectable="true">
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              <CommandItem
                value="__reset__"
                keywords={[resetLabel]}
                aria-checked={selected.length === 0}
                onSelect={() => onChange([])}
              >
                <CheckMark checked={selected.length === 0} />
                {resetLabel}
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  value={option.value}
                  keywords={[option.label]}
                  aria-checked={selected.includes(option.value)}
                  onSelect={() => toggle(option.value)}
                >
                  <CheckMark checked={selected.includes(option.value)} />
                  {option.color && (
                    <span
                      className="mr-2 h-2 w-2 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: option.color }}
                    />
                  )}
                  <span className="truncate">{option.label}</span>
                  {option.hint && (
                    <span className="ml-auto pl-2 text-xs tabular-nums text-muted-foreground">
                      {option.hint}
                    </span>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

const CheckMark = ({ checked }: { checked: boolean }): ReactNode => (
  <span
    aria-hidden="true"
    className={cn(
      "mr-2 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border border-primary",
      checked ? "bg-primary text-primary-foreground" : "opacity-50",
    )}
  >
    {checked && <Check className="h-3 w-3" />}
  </span>
);

export { MultiSelectPopover };
