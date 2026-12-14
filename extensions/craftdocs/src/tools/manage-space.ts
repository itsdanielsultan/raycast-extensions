import { Tool } from "@raycast/api";
import { changeSpace } from "../core/spaces";
type Input = {
  /** Space ID from list-spaces. */
  spaceId: string;
  /** Display name in Raycast only. Empty restores the Craft name. */
  name?: string;
  /** Enable or disable this connection in Raycast. */
  enabled?: boolean;
};
export const confirmation: Tool.Confirmation<Input> = async (i) => ({
  message: "Update this Space in Raycast?",
  info: [
    { name: "Space", value: i.spaceId },
    { name: "Display Name", value: i.name },
    { name: "Enabled", value: i.enabled?.toString() },
  ],
});
export default async function update(i: Input) {
  await changeSpace(i.spaceId, { enabled: i.enabled, name: i.name });
  return "Space updated.";
}
