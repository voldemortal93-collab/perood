"use client"

import { useEffect, useRef, type ReactNode } from "react"
import { ClipboardList, House, MessageCircle, Store, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"
import type { AccountType, Screen } from "@/lib/abang"

export type AppTab = "home" | "rentals" | "chat" | "shop" | "profile"

const navigation = [
  { id: "home", label: "Home", icon: House },
  { id: "rentals", label: "Rentals", icon: ClipboardList },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "profile", label: "Profile", icon: UserRound },
] as const

const ownerNavigation = [
  { id: "shop", label: "Shop", icon: Store },
  { id: "rentals", label: "Requests", icon: ClipboardList },
  { id: "chat", label: "Chat", icon: MessageCircle },
  { id: "profile", label: "Profile", icon: UserRound },
] as const

export function AppShell({
  children,
  screen,
  accountType,
  pendingCount,
  showNavigation = true,
  onNavigate,
}: {
  children: ReactNode
  screen: Screen
  accountType?: AccountType
  pendingCount?: number
  showNavigation?: boolean
  onNavigate?: (tab: AppTab) => void
}) {
  const contentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0
  }, [screen])

  const activeTab: AppTab =
    screen === "details" || screen === "search" || screen === "search-results"
      ? "home"
      : screen === "chat"
        ? "chat"
        : screen === "owner-items"
          ? "shop"
          : screen === "profile" || screen === "ratings-history"
            ? "profile"
            : "rentals"

  const visibleNavigation = accountType === "owner" ? ownerNavigation : navigation

  return (
    <div className="app-stage">
      <div className="phone-frame">
        <div className="phone-screen">
          <div className="phone-status-bar" aria-hidden="true">
            <span className="phone-time">09:41</span>
            <span className="phone-island" />
            <span className="phone-status-icons">
              <svg viewBox="0 0 20 14" fill="currentColor" className="size-3">
                <path d="M1 12.5h2.5V8H1v4.5Zm4 0h2.5V5H5v7.5Zm4 0h2.5V2H9v10.5Zm4 0h2.5V.5H13v12Z" />
              </svg>
              <svg viewBox="0 0 18 14" fill="none" className="size-3">
                <path d="M2 5.5a10 10 0 0 1 14 0M4.5 8a6.5 6.5 0 0 1 9 0M7 10.5a3 3 0 0 1 4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <circle cx="9" cy="12" r="1" fill="currentColor" />
              </svg>
              <svg viewBox="0 0 22 12" fill="none" className="size-4">
                <rect x="1" y="1" width="17" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
                <path d="M20 4v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                <rect x="3" y="3" width="11" height="6" rx="1" fill="currentColor" />
              </svg>
            </span>
          </div>

          <div ref={contentRef} className="phone-content">{children}</div>

          {showNavigation && onNavigate ? (
            <nav className={cn("mobile-tab-bar", accountType === "owner" && "mobile-tab-bar--owner")} aria-label="Primary navigation">
              {visibleNavigation.map(({ id, label, icon: Icon }) => {
                const tabLabel = id === "rentals" && accountType === "owner" ? "Requests" : label
                const badgeCount = id === "rentals" ? pendingCount : undefined

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      contentRef.current?.scrollTo({ top: 0, behavior: "smooth" })
                      onNavigate(id)
                    }}
                    aria-current={activeTab === id ? "page" : undefined}
                    aria-label={tabLabel}
                    className={cn(
                      "relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[9px] font-medium leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                      activeTab === id ? "text-accent" : "text-white/75 hover:text-white",
                    )}
                  >
                    <span className="relative">
                      <Icon aria-hidden="true" className="size-[21px]" strokeWidth={activeTab === id ? 2.3 : 1.9} />
                      {badgeCount ? (
                        <span className="absolute -right-2 -top-1 grid size-4 place-items-center rounded-full bg-accent text-[8px] font-bold text-accent-foreground">
                          {badgeCount > 9 ? "9+" : badgeCount}
                        </span>
                      ) : null}
                    </span>
                    <span className="max-w-full truncate">{tabLabel}</span>
                  </button>
                )
              })}
            </nav>
          ) : null}
        </div>
      </div>
    </div>
  )
}
