import { Tool } from "@raycast/api";
import { connect } from "../core/spaces";
type Input = {
  /** Document ID returned by search-blocks. */
  documentId: string;
  /** Markdown to insert. */
  content: string;
  /** Where to insert the content. */
  position?: "beginning" | "end";
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export const confirmation: Tool.Confirmation<Input> = async (i) => ({
  message: "Add content to a Craft document?",
  info: [
    { name: "Space", value: (await connect(i.spaceId)).label },
    { name: "Document", value: i.documentId },
    { name: "Content", value: i.content },
    { name: "Position", value: i.position || "end" },
  ],
});
export default async function append(i: Input) {
  return (await connect(i.spaceId)).api.append(
    { pageId: i.documentId },
    i.content,
    i.position === "beginning" ? "start" : "end",
  );
}
