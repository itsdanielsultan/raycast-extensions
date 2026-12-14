import { Workspace } from "./ui/shared";
import { Tasks } from "./ui/tasks";
export default function Command() {
  return <Workspace>{(s) => <Tasks s={s} />}</Workspace>;
}
