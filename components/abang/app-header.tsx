"use client"

import { Button } from "@/components/ui/button"
import { Logo } from "./ui"
import type { SampleUser } from "@/lib/abang"

export function AppHeader({
  user,
  onSignOut,
}: {
  user: SampleUser
  onSignOut: () => void
}) {
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Logo />
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold leading-tight text-foreground">
              {user.name}
            </p>
            <p className="text-xs leading-tight text-muted-foreground">
              {user.type === "owner"
                ? (user.org ?? "Shop Owner")
                : "Customer"}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        </div>
      </div>
    </header>
  )
}
