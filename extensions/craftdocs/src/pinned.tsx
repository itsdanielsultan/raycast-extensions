import { Workspace } from "./ui/shared";
import { Documents } from "./ui/documents";

export default function Command() {
  return <Workspace>{(s) => <Documents s={s} mode="pinned" />}</Workspace>;
}
