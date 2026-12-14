import { Workspace } from "./ui/shared";
import { TaskForm } from "./ui/forms";

export default function Command() {
  return <Workspace>{(s) => <TaskForm s={s} />}</Workspace>;
}
