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
  "common.copy": "Copy",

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

  "onboarding.welcome.title": "Welcome to your family home",
  "onboarding.welcome.subtitle":
    "One private place to stay close and take care of each other.",
  "onboarding.welcome.value1Title": "Stay close",
  "onboarding.welcome.value1Body":
    "Share photos, voices and moments with your family only.",
  "onboarding.welcome.value2Title": "Coordinate quietly",
  "onboarding.welcome.value2Body":
    "Tasks, medications and visits — organized without confusion.",
  "onboarding.welcome.value3Title": "Private by design",
  "onboarding.welcome.value3Body":
    "Your family space is yours. Nobody outside can see anything.",
  "onboarding.welcome.createAccount": "Create an account",
  "onboarding.welcome.signIn": "I already have an account",
  "onboarding.welcome.join": "I received an invitation",

  "onboarding.decide.title": "Set up your family",
  "onboarding.decide.subtitle": "How would you like to start?",
  "onboarding.decide.createTitle": "Create a family",
  "onboarding.decide.createBody": "Start a new family space and invite relatives.",
  "onboarding.decide.joinTitle": "Join with an invitation",
  "onboarding.decide.joinBody": "You received an invite link or code from your family.",

  "onboarding.createFamily.title": "Create your family profile",
  "onboarding.createFamily.subtitle": "Give your family space a name.",
  "onboarding.createFamily.nameLabel": "Family name",
  "onboarding.createFamily.namePlaceholder": "e.g. The Hartley Family",
  "onboarding.createFamily.timezoneLabel": "Time zone",

  "onboarding.join.title": "Join your family",
  "onboarding.join.subtitle": "Paste the invitation code or open the invite link.",
  "onboarding.join.tokenLabel": "Invitation code",
  "onboarding.join.accept": "Join family",
  "onboarding.join.pendingHint":
    "We detected an invitation link — tap Join to confirm.",

  "onboarding.invite.title": "Invite your relatives",
  "onboarding.invite.subtitle":
    "Send a secure invitation link. Only the invited email can accept it.",
  "onboarding.invite.emailLabel": "Their email",
  "onboarding.invite.roleLabel": "Their role",
  "onboarding.invite.send": "Create invitation",
  "onboarding.invite.created":
    "Invitation created. Share the code with them securely.",
  "onboarding.invite.share": "Share invite link",
  "onboarding.invite.pending": "Pending invitations",
  "onboarding.invite.noneYet": "No pending invitations yet.",
  "onboarding.invite.revoke": "Revoke",
  "onboarding.invite.expiresNote": "Expires",

  "onboarding.permissions.title": "Roles & permissions",
  "onboarding.permissions.subtitle":
    "Choose what each family member can see and manage. Parents stay in control of their own information.",
  "onboarding.permissions.empty":
    "No other members yet. You can invite them now or later from Settings.",
  "onboarding.permissions.viewCheckins": "See daily check-ins",
  "onboarding.permissions.viewRequests": "See help requests",
  "onboarding.permissions.manageMedications": "Manage medications",
  "onboarding.permissions.manageAppointments": "Manage appointments",

  "onboarding.notifications.title": "Notifications",
  "onboarding.notifications.subtitle":
    "Decide how the app reaches you. Quiet hours are always respected.",
  "onboarding.notifications.push": "Push notifications",
  "onboarding.notifications.email": "Email notifications",
  "onboarding.notifications.quietStart": "Quiet hours start",
  "onboarding.notifications.quietEnd": "Quiet hours end",
  "onboarding.notifications.note":
    "Delivery activates with the notification engine (Phase 6); your choices are stored now.",

  "onboarding.done.title": "Your family home is ready",
  "onboarding.done.subtitle": "Here is what lives inside:",
  "onboarding.done.feature.council": "Family Council — a private feed for your family",
  "onboarding.done.feature.parent": "Parent Home — one-tap “I'm OK” and help requests",
  "onboarding.done.feature.dashboard": "Family Dashboard — everything at a glance",
  "onboarding.done.feature.tasks": "Tasks — share the load fairly",
  "onboarding.done.feature.medications": "Medications — reminders and confirmations",
  "onboarding.done.feature.appointments": "Appointments — visits and rides, planned",
  "onboarding.done.feature.memories": "Memory Vault — your family's private albums",
  "onboarding.done.feature.feedback": "Your Voice Matters — tell us what to improve",
  "onboarding.done.enter": "Enter your family home",

  "family.error.nameLength": "Family name must be 2–80 characters.",
  "family.error.invalidToken": "That invitation code doesn't look right.",
  "family.error.timeFormat": "Use HH:MM (24-hour) format.",
  "family.error.alreadyMember": "You already belong to a family.",
  "family.error.inviteNotFound": "This invitation is not valid anymore.",
  "family.error.inviteExpired": "This invitation has expired. Ask for a new one.",
  "family.error.inviteEmailMismatch":
    "This invitation was sent to another email address.",
  "family.error.adminRequired": "Only family admins can do that.",

  "roles.owner": "Owner",
  "roles.admin": "Admin",
  "roles.parent": "Parent",
  "roles.member": "Member",
  "roles.adminDescription": "Manages the family, members and settings.",
  "roles.parentDescription": "The elder this family cares about.",
  "roles.memberDescription": "Joins the feed and helps with care.",
} as const;

export type Dictionary = { [K in keyof typeof en]: string };
export type StringKey = keyof typeof en;
