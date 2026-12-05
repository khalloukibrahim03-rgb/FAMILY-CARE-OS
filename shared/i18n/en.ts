// Canonical English dictionary. Every user-facing string lives here.
// Arabic and French are added per phase (see ar.ts / fr.ts).

export const en = {
  "app.name": "FAMILY CARE OS",
  "app.tagline": "Closer Families. Better Care. Stronger Connections.",

  "common.continue": "Continue",
  "common.cancel": "Cancel",
  "common.save": "Save",
  "common.loading": "Loading…",
  "common.comingSoon": "Coming in an upcoming release",
  "common.error": "Something went wrong. Please try again.",
  "common.back": "Back",

  "auth.welcomeTitle": "Welcome to your family home",
  "auth.welcomeSubtitle":
    "Stay close to the people you love and coordinate care together — privately.",
  "auth.signInTitle": "Sign in",
  "auth.signInSubtitle": "Good to see you again.",
  "auth.signUpTitle": "Create your account",
  "auth.signUpSubtitle": "A private home for your family, in a few steps.",
  "auth.email": "Email",
  "auth.password": "Password",
  "auth.confirmPassword": "Confirm password",
  "auth.fullName": "Full name",
  "auth.signIn": "Sign in",
  "auth.signUp": "Create account",
  "auth.forgotPassword": "Forgot password?",
  "auth.noAccount": "New here? Create an account",
  "auth.haveAccount": "Already have an account? Sign in",
  "auth.sendResetLink": "Send reset link",
  "auth.resetSent": "Check your inbox — we sent you a link to reset your password.",
  "auth.resetTitle": "Choose a new password",
  "auth.resetSave": "Save new password",
  "auth.resetDone": "Your password has been updated. You are signed in.",
  "auth.emailVerification":
    "Almost done! Check your inbox to verify your email, then sign in.",
  "auth.signOut": "Sign out",
  "auth.signedInAs": "Signed in as",

  "auth.error.invalidEmail": "Please enter a valid email address.",
  "auth.error.passwordLength": "Password must be at least 8 characters.",
  "auth.error.passwordMatch": "Passwords do not match.",
  "auth.error.required": "This field is required.",
  "auth.error.invalidCredentials": "Incorrect email or password.",
  "auth.error.emailInUse": "An account with this email already exists.",
  "auth.error.rateLimited": "Too many attempts. Please wait a moment.",

  "nav.dashboard": "Family Dashboard",
  "nav.parent": "Parent Home",
  "nav.feedback": "Your Voice Matters",
  "nav.settings": "Settings",

  "dashboard.title": "Family Dashboard",
  "dashboard.phaseNote":
    "Phase 4 will bring check-ins, tasks, medications and appointments here.",
  "dashboard.recentActivity": "Recent family activity",

  "parent.title": "Home",
  "parent.checkIn": "I'M OK ❤️",
  "parent.share": "SHARE SOMETHING",
  "parent.need": "I NEED SOMETHING",
  "parent.phaseNote":
    "These three actions become live in Phase 3. Your family dashboard stays in your pocket meanwhile.",

  "feedback.title": "YOUR VOICE MATTERS ❤️",
  "feedback.subtitle": "Tell us what would make this app better for your family.",
  "feedback.general": "General feedback",
  "feedback.feature": "Suggest a feature",
  "feedback.bug": "Report a problem",
  "feedback.rating": "Rate the app",
  "feedback.anonymous": "Send anonymously",
  "feedback.phaseNote": "Submission forms arrive in Phase 8.",

  "settings.title": "Settings",
  "settings.account": "Account",
  "settings.deleteAccount": "Delete my account",
  "settings.deleteAccountNote":
    "Account deletion is prepared and will be enabled with onboarding (Phase 2).",
  "settings.language": "Language",
} as const;

export type Dictionary = { [K in keyof typeof en]: string };
export type StringKey = keyof typeof en;
