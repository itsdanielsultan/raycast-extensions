import { WithAccessTokenComponentOrFn, withAccessToken } from "@raycast/utils";
import { getOAuthToken, google } from "../api/googleAuth";

export function withGoogleAuth(componentOrFn: WithAccessTokenComponentOrFn) {
  return withAccessToken({
    authorize: getOAuthToken,
    client: google.client,
    onAuthorize: google.onAuthorize,
  })(componentOrFn);
}
