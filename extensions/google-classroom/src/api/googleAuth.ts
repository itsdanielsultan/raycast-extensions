import { LocalStorage, environment, getPreferenceValues } from "@raycast/api";
import { OAuthService } from "@raycast/utils";

let email: string | undefined;
const EMAIL_KEY = "account-email";
const preferences = getPreferenceValues<Preferences>();

export const isTeacher = preferences.classroomRole === "teacher";

function decodeJWT(token: string): { email?: string } {
  const payload = token.split(".")[1];
  const decoded = Buffer.from(payload, "base64").toString("utf-8");
  return JSON.parse(decoded);
}

const SCOPES = [
  "classroom.courses.readonly",
  "classroom.rosters.readonly",
  "classroom.profile.emails",
  "classroom.announcements.readonly",
  isTeacher ? "classroom.coursework.students.readonly" : "classroom.coursework.me.readonly",
  "classroom.courseworkmaterials.readonly",
  "classroom.topics.readonly",
  // Needed to download the Drive files attached to posts
  "drive.readonly",
];

export const google = OAuthService.google({
  // The Classroom API has to be enabled in the Google Cloud project that owns the client,
  // which isn't the case for Raycast's own Google client
  clientId: preferences.clientId.trim(),
  // Keep existing student sessions, and get separate consent for the teacher scope.
  providerId: isTeacher ? "google-classroom-teacher" : undefined,
  authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenUrl: "https://oauth2.googleapis.com/token",
  scope: ["openid", "email", ...SCOPES.map((scope) => `https://www.googleapis.com/auth/${scope}`)].join(" "),
  extraParameters: { access_type: "offline" },
  async onAuthorize({ idToken }) {
    // Google only sends the ID token when signing in, not when it refreshes the access token. Without
    // remembering the address, the account would become unknown an hour after signing in.
    const storageKey = isTeacher ? `${EMAIL_KEY}:teacher` : EMAIL_KEY;
    email = idToken ? decodeJWT(idToken).email : await LocalStorage.getItem<string>(storageKey);
    if (idToken && email) await LocalStorage.setItem(storageKey, email);
  },
});

let pendingToken: Promise<string> | undefined;

// The token handed over by `withAccessToken` expires after an hour, which a command left open can outlive.
// `authorize` returns the stored token and refreshes it once it expired.
export function getOAuthToken(): Promise<string> {
  return (pendingToken ??= readOAuthToken().finally(() => (pendingToken = undefined)));
}

async function readOAuthToken(): Promise<string> {
  const tokens = await google.client.getTokens();
  if (environment.commandMode !== "menu-bar") {
    // OAuthService returns an expired access token unchanged if it has no refresh token.
    if (tokens?.accessToken && tokens.isExpired() && !tokens.refreshToken) {
      await google.client.removeTokens();
    }
    return google.authorize();
  }

  // A passive menu-bar refresh leaves interactive authorization to Connect Account.
  if (!tokens?.accessToken || tokens.isExpired()) {
    throw new Error("Run Connect Account to renew access to Google Classroom.");
  }
  return tokens.accessToken;
}

export function getAccountEmail(): string | undefined {
  return email;
}

export function getAccountCacheKey(): string {
  const account = getAccountEmail() ?? "";
  return isTeacher ? `teacher:${account}` : account;
}

// Makes Google links open with the authenticated account instead of the browser's default one
export function withAuthUser(link: string): string {
  if (!email) return link;

  const url = new URL(link);
  url.searchParams.set("authuser", email);
  return url.toString();
}
