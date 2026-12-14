import { Workspace } from "./ui/shared";
import { Folders } from "./ui/documents";

export default function Command() {
  return <Workspace>{(s) => <Folders s={s} />}</Workspace>;
}
