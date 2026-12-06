import { cn } from "@/lib/utils"
import type { SearchMode } from "@/lib/abang"

export function SearchModeToggle({
  value,
  onChange,
  className,
}: {
  value: SearchMode
  onChange: (value: SearchMode) => void
  className?: string
}) {
  return (
    <div role="group" aria-label="Choose what to search" className={cn("inline-flex rounded-full border border-border bg-card p-1", className)}>
      {(["items", "stores"] as const).map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onChange(mode)}
          className={cn(
            "min-h-8 rounded-full px-3 text-[10px] font-semibold capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            value === mode ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {mode}
        </button>
      ))}
    </div>
  )
}
