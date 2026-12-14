import { Workspace } from "./ui/shared";
import { Agenda } from "./ui/tasks";
export default function Command() {
  return <Workspace>{(s) => <Agenda s={s} />}</Workspace>;
}
