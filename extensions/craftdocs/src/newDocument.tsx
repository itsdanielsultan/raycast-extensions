import { Workspace } from "./ui/shared";
import { NewDocument } from "./ui/forms";

export default function Command() {
  return <Workspace>{(s) => <NewDocument s={s} />}</Workspace>;
}
