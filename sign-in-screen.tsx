"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { LoaderCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { authClient } from "@/lib/auth/client"
import { saveUserProfile } from "@/lib/account-actions"
import { cn } from "@/lib/utils"
import { SAMPLE_USERS, type AccountProfileInput, type AccountType } from "@/lib/abang"
import { PormaMark } from "./ui"

type SignUpFields = {
  firstName: string
  lastName: string
  email: string
  phone: string
  password: string
  confirmPassword: string
  homeAddress: string
  storeName: string
  storeAddress: string
  storeDescription: string
}

const emptyForm: SignUpFields = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  homeAddress: "",
  storeName: "",
  storeAddress: "",
  storeDescription: "",
}

export function SignInScreen() {
  const router = useRouter()
  const [accountType, setAccountType] = useState<AccountType>("individual")
  const [mode, setMode] = useState<"signup" | "login">("signup")
  const [form, setForm] = useState<SignUpFields>(emptyForm)
  const [identifier, setIdentifier] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [authError, setAuthError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isPending, startTransition] = useTransition()
  const isBusy = isSubmitting || isPending

  function updateField(field: keyof SignUpFields, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: "" }))
    setAuthError("")
  }

  async function submitSignUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    const required = (key: keyof SignUpFields, label: string) => {
      if (!form[key].trim()) nextErrors[key] = `${label} is required`
    }

    required("firstName", "First name")
    required("lastName", "Last name")
    required("email", "Email")
    required("phone", "Phone number")
    required("password", "Password")
    required("confirmPassword", "Confirm password")

    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = "Enter a valid email address"
    }
    if (form.password && form.password.length < 8) {
      nextErrors.password = "Use at least 8 characters"
    } else if (form.password.length > 128) {
      nextErrors.password = "Use 128 characters or fewer"
    }
    if (form.confirmPassword && form.password !== form.confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match"
    }
    if (accountType === "owner") {
      required("storeName", "Store name")
      required("storeAddress", "Store address")
      required("storeDescription", "Store description")
    }

    setErrors(nextErrors)
    setAuthError("")
    if (Object.keys(nextErrors).length) return

    const profile: AccountProfileInput = {
      accountType,
      phone: form.phone.trim(),
      address: accountType === "individual" ? form.homeAddress.trim() : form.storeAddress.trim(),
      storeName: accountType === "owner" ? form.storeName.trim() : "",
      storeAddress: accountType === "owner" ? form.storeAddress.trim() : "",
      storeDescription: accountType === "owner" ? form.storeDescription.trim() : "",
    }

    setIsSubmitting(true)
    try {
      const { error } = await authClient.signUp.email({
        email: form.email.trim().toLowerCase(),
        name: `${form.firstName.trim()} ${form.lastName.trim()}`,
        password: form.password,
      })

      if (error) {
        setAuthError("We couldn't create your account. Check your details and try again.")
        return
      }

      const profileResult = await saveUserProfile(profile)
      if (profileResult.error) {
        setAuthError(profileResult.error)
        startTransition(() => router.refresh())
        return
      }

      startTransition(() => router.refresh())
    } catch {
      setAuthError("We couldn't create your account. Check your details and try again.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function submitLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = identifier.trim().toLowerCase()
    if (!email || !loginPassword) {
      setAuthError("Enter your email and password.")
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthError("Enter a valid email and password.")
      return
    }

    setAuthError("")
    setIsSubmitting(true)
    try {
      const { error } = await authClient.signIn.email({ email, password: loginPassword })
      if (error) {
        setAuthError("We couldn't sign you in. Check your email and password.")
        return
      }
      startTransition(() => router.refresh())
    } catch {
      setAuthError("We couldn't sign you in. Check your email and password.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function useDemoAccount() {
    const demoUser = SAMPLE_USERS[accountType]
    const password = "AbangSample2026!"
    const demoProfile: AccountProfileInput = {
      accountType: demoUser.type,
      phone: "09170000000",
      address: demoUser.type === "individual" ? "Makati City" : "",
      storeName: demoUser.type === "owner" ? demoUser.org ?? "Aurelia Dress Studio" : "",
      storeAddress: demoUser.type === "owner" ? "Makati City" : "",
      storeDescription: demoUser.type === "owner" ? "A sample boutique for special-occasion dress rentals." : "",
    }
    setIdentifier(demoUser.email)
    setLoginPassword(password)
    setAuthError("")
    setIsSubmitting(true)

    async function tryDemoSignIn() {
      try {
        const { error } = await authClient.signIn.email({ email: demoUser.email, password })
        return !error
      } catch {
        return false
      }
    }

    try {
      let authenticated = await tryDemoSignIn()

      if (!authenticated) {
        try {
          const { error } = await authClient.signUp.email({
            email: demoUser.email,
            name: demoUser.name,
            password,
          })
          authenticated = !error
        } catch {
          authenticated = false
        }

        if (!authenticated) authenticated = await tryDemoSignIn()
      }

      if (!authenticated) {
        setAuthError("The sample account is unavailable. Try again later.")
        return
      }

      const profileResult = await saveUserProfile(demoProfile)
      if (profileResult.error) {
        setAuthError(profileResult.error)
        return
      }

      startTransition(() => router.refresh())
    } catch {
      setAuthError("The sample account is unavailable. Try again later.")
    } finally {
      setIsSubmitting(false)
    }
  }

  function changeMode(nextMode: "signup" | "login") {
    setMode(nextMode)
    setErrors({})
    setAuthError("")
  }

  return (
    <main className="auth-page">
      <div className="auth-brand">
        <PormaMark className="mb-1 size-10" />
        <h1>{mode === "signup" ? "Sign Up" : "Log In"}</h1>
      </div>

      <div className="auth-role-toggle" aria-label="Account type">
        {(["individual", "owner"] as AccountType[]).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => {
              if (
                type !== accountType &&
                identifier.trim().toLowerCase() === SAMPLE_USERS[accountType].email
              ) {
                setIdentifier("")
                setLoginPassword("")
              }
              setAccountType(type)
              setErrors({})
              setAuthError("")
            }}
            aria-pressed={accountType === type}
            className={cn(
              "auth-role-option",
              accountType === type && "auth-role-option-active",
            )}
          >
            {type === "individual" ? "Individual" : "Shop Owner"}
          </button>
        ))}
      </div>

      {mode === "signup" ? (
        <form onSubmit={submitSignUp} className="auth-form" noValidate aria-busy={isBusy}>
          <div className="grid grid-cols-[1.2fr_0.9fr] gap-1.5">
            <AuthField
              id="first-name"
              label="First Name"
              value={form.firstName}
              onChange={(value) => updateField("firstName", value)}
              error={errors.firstName}
              autoComplete="given-name"
            />
            <AuthField
              id="last-name"
              label="Last Name"
              value={form.lastName}
              onChange={(value) => updateField("lastName", value)}
              error={errors.lastName}
              autoComplete="family-name"
            />
          </div>

          {accountType === "owner" ? (
            <AuthField
              id="store-name"
              label="Store Name"
              value={form.storeName}
              onChange={(value) => updateField("storeName", value)}
              error={errors.storeName}
              autoComplete="organization"
            />
          ) : null}

          <AuthField
            id="signup-email"
            label="Email"
            type="email"
            value={form.email}
            onChange={(value) => updateField("email", value)}
            error={errors.email}
            autoComplete="email"
          />
          <AuthField
            id="signup-phone"
            label="Phone Number"
            type="tel"
            value={form.phone}
            onChange={(value) => updateField("phone", value)}
            error={errors.phone}
            autoComplete="tel"
          />
          <AuthField
            id="signup-password"
            label="Password"
            type="password"
            value={form.password}
            onChange={(value) => updateField("password", value)}
            error={errors.password}
            autoComplete="new-password"
          />
          <AuthField
            id="confirm-password"
            label="Confirm Password"
            type="password"
            value={form.confirmPassword}
            onChange={(value) => updateField("confirmPassword", value)}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />

          {accountType === "individual" ? (
            <AuthField
              id="home-address"
              label="Home Address (Optional)"
              value={form.homeAddress}
              onChange={(value) => updateField("homeAddress", value)}
              autoComplete="street-address"
            />
          ) : (
            <>
              <AuthField
                id="store-address"
                label="Store Address"
                value={form.storeAddress}
                onChange={(value) => updateField("storeAddress", value)}
                error={errors.storeAddress}
                autoComplete="street-address"
              />
              <label className="auth-field" htmlFor="store-description">
                <span className="auth-field-heading">
                  <span>Store Description</span>
                  {errors.storeDescription ? <span className="auth-field-error">{errors.storeDescription}</span> : null}
                </span>
                <textarea
                  id="store-description"
                  value={form.storeDescription}
                  onChange={(event) => updateField("storeDescription", event.target.value)}
                  aria-invalid={!!errors.storeDescription}
                  className="auth-textarea"
                  rows={3}
                />
              </label>
            </>
          )}

          {authError ? <p role="alert" className="auth-error-banner">{authError}</p> : null}
          <Button type="submit" size="lg" className="auth-submit" disabled={isBusy} aria-busy={isBusy}>
            {isBusy ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
            {isBusy ? "Creating account..." : "Create Account"}
          </Button>
        </form>
      ) : (
        <form onSubmit={submitLogin} className="auth-form auth-login-form" noValidate aria-busy={isBusy}>
          <AuthField
            id="login-identifier"
            label="Email"
            type="email"
            value={identifier}
            onChange={(value) => setIdentifier(value)}
            autoComplete="username"
          />
          <AuthField
            id="login-password"
            label="Password"
            type="password"
            value={loginPassword}
            onChange={(value) => setLoginPassword(value)}
            autoComplete="current-password"
          />
          {authError ? <p role="alert" className="auth-error-banner">{authError}</p> : null}
          <Button type="submit" size="lg" className="auth-submit" disabled={isBusy} aria-busy={isBusy}>
            {isBusy ? <LoaderCircle data-icon="inline-start" aria-hidden="true" className="animate-spin" /> : null}
            {isBusy ? "Signing in..." : "Log In"}
          </Button>
          <button type="button" onClick={useDemoAccount} disabled={isBusy} className="auth-demo-link">
            Use the {accountType === "individual" ? "renter" : "shop owner"} sample account
          </button>
        </form>
      )}

      <div className="auth-footer">
        <p>{mode === "signup" ? "Already have an account?" : "New to Pormá?"}</p>
        <button
          type="button"
          onClick={() => changeMode(mode === "signup" ? "login" : "signup")}
          className="auth-mode-button"
        >
          {mode === "signup" ? "LOG IN" : "SIGN UP"}
        </button>
      </div>
    </main>
  )
}

function AuthField({
  id,
  label,
  value,
  onChange,
  type = "text",
  error,
  autoComplete,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  error?: string
  autoComplete?: string
}) {
  return (
    <label className="auth-field" htmlFor={id}>
      <span className="auth-field-heading">
        <span>{label}</span>
        {error ? <span className="auth-field-error">{error}</span> : null}
      </span>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className="auth-input"
      />
      {error ? <span id={`${id}-error`} className="sr-only">{error}</span> : null}
    </label>
  )
}
