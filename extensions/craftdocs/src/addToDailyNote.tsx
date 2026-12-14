import { Workspace } from "./ui/shared";
import { Capture } from "./ui/forms";

export default function Command() {
  return <Workspace>{(s) => <Capture s={s} />}</Workspace>;
}
