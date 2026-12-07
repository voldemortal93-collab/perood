"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth/client"
import { saveUserProfile } from "@/lib/account-actions"
import { type AccountProfileInput, type AccountType } from "@/lib/abang"
import { cn } from "@/lib/utils"
import { PormaMark } from "./ui"

const emptyProfile: AccountProfileInput = {
  accountType: "individual",
  phone: "",
  address: "",
  storeName: "",
  storeAddress: "",
  storeDescription: "",
}

export function ProfileSetupScreen({ name }: { name: string }) {
  const router = useRouter()
  const [profile, setProfile] = useState<AccountProfileInput>(emptyProfile)
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPending, startTransition] = useTransition()
  const isBusy = isSubmitting || isPending

  function updateField(field: keyof AccountProfileInput, value: string) {
    setProfile((current) => ({ ...current, [field]: value }))
    setError("")
  }

  async function submitProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!profile.phone.trim()) {
      setError("Enter a phone number to continue.")
      return
    }
    if (
      profile.accountType === "owner" &&
      (!profile.storeName.trim() || !profile.storeAddress.trim() || !profile.storeDescription.trim())
    ) {
      setError("Add a store name, address, and description to continue.")
      return
    }

    setError("")
    setIsSubmitting(true)

    try {
      const result = await saveUserProfile(profile)
      if (result.error) {
        setError(result.error)
        return
      }
      startTransition(() => router.refresh())
    } catch {
      setError("We couldn't save your profile. Please try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function signOut() {
    setError("")
    const { error: signOutError } = await authClient.signOut()
    if (signOutError) {
      setError("We couldn't sign you out. Please try again.")
      return
    }
    router.refresh()
  }

  return (
    <main className="auth-page">
      <div className="auth-brand">
        <PormaMark className="mb-1 size-10" />
        <h1>Complete your profile</h1>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">Welcome, {name}. Choose how you&apos;ll use Pormá.</p>
      </div>

      <div className="auth-role-toggle" aria-label="Account type">
        {(["individual", "owner"] as AccountType[]).map((accountType) => (
          <button
            key={accountType}
            type="button"
            onClick={() => updateField("accountType", accountType)}
            aria-pressed={profile.accountType === accountType}
            className={cn(
              "auth-role-option",
              profile.accountType === accountType && "auth-role-option-active",
            )}
          >
            {accountType === "individual" ? "Individual" : "Shop Owner"}
          </button>
        ))}
      </div>

      <form onSubmit={submitProfile} className="auth-form" noValidate>
        <ProfileField
          id="profile-phone"
          label="Phone Number"
          value={profile.phone}
          onChange={(value) => updateField("phone", value)}
          autoComplete="tel"
          maxLength={40}
        />

        {profile.accountType === "individual" ? (
          <ProfileField
            id="profile-address"
            label="Home Address (Optional)"
            value={profile.address}
            onChange={(value) => updateField("address", value)}
            autoComplete="street-address"
            maxLength={500}
          />
        ) : (
          <>
            <ProfileField
              id="profile-store-name"
              label="Store Name"
              value={profile.storeName}
              onChange={(value) => updateField("storeName", value)}
              autoComplete="organization"
              maxLength={160}
            />
            <ProfileField
              id="profile-store-address"
              label="Store Address"
              value={profile.storeAddress}
              onChange={(value) => updateField("storeAddress", value)}
              autoComplete="street-address"
              maxLength={300}
            />
            <label className="auth-field" htmlFor="profile-store-description">
              <span className="auth-field-heading"><span>Store Description</span></span>
              <textarea
                id="profile-store-description"
                value={profile.storeDescription}
                onChange={(event) => updateField("storeDescription", event.target.value)}
                className="auth-textarea"
                rows={3}
                maxLength={1_000}
              />
            </label>
          </>
        )}

        {error ? <p role="alert" className="auth-error-banner">{error}</p> : null}
        <Button type="submit" size="lg" className="auth-submit" disabled={isBusy} aria-busy={isBusy}>
          {isBusy ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
          {isBusy ? "Saving profile..." : "Continue"}
        </Button>
      </form>

      <button type="button" onClick={signOut} className="auth-demo-link">
        Sign out
      </button>
    </main>
  )
}

function ProfileField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  maxLength,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  autoComplete?: string
  maxLength: number
}) {
  return (
    <label className="auth-field" htmlFor={id}>
      <span className="auth-field-heading"><span>{label}</span></span>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        maxLength={maxLength}
        className="auth-input"
      />
    </label>
  )
}
