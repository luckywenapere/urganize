// The Google sign-in callback (`/login/callback`) sends a person back to
// `/login?error=<code>` when it cannot finish. Nothing on `/login` read that
// parameter, so a failed sign-in landed on a clean login form with no message
// and no clue what to do. Each known code maps to one plain sentence that names
// a way forward; an unknown or missing code shows nothing rather than a guess.
const MESSAGES: Record<string, string> = {
  callback_timeout: 'Google sign-in took too long to finish. Try again, or use your email.',
  callback_no_session: 'Google sign-in did not finish. Try again, or use your email.',
  callback_failed: 'Google sign-in did not work this time. Try again, or use your email.',
  // URG-386: /login/callback shows "This link has expired." itself; this is
  // only for a link that reaches /login with the code.
  otp_expired: 'That confirmation link has expired. Log in with your email to get a new one.',
};

export function describeCallbackError(code: string | null | undefined): string | null {
  if (!code) return null;
  return Object.prototype.hasOwnProperty.call(MESSAGES, code) ? MESSAGES[code] : null;
}
