import { Tool } from "@raycast/api";
import { connect } from "../core/spaces";
type Input = {
  /** Title for an unsorted document. */
  title: string;
  /** Optional Markdown body. */
  content?: string;
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export const confirmation: Tool.Confirmation<Input> = async (i) => ({
  message: "Create a Craft document?",
  info: [
    { name: "Space", value: (await connect(i.spaceId)).label },
    { name: "Title", value: i.title },
    { name: "Content", value: i.content },
  ],
});
export default async function create(i: Input) {
  return (await connect(i.spaceId)).api.create(i.title, i.content);
}
