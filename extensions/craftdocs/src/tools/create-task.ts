import { Tool } from "@raycast/api";
import { connect } from "../core/spaces";
type Input = {
  /** Task text. */
  title: string;
  /** Daily Note location YYYY-MM-DD. Omit for Inbox. */
  date?: string;
  /** Scheduled date YYYY-MM-DD. */
  scheduleDate?: string;
  /** Deadline YYYY-MM-DD. */
  deadlineDate?: string;
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export const confirmation: Tool.Confirmation<Input> = async (i) => ({
  message: "Create a Craft task?",
  info: [
    { name: "Space", value: (await connect(i.spaceId)).label },
    { name: "Destination", value: i.date || "Inbox" },
    { name: "Task", value: i.title },
    { name: "Schedule", value: i.scheduleDate },
    { name: "Deadline", value: i.deadlineDate },
  ],
});
export default async function create(i: Input) {
  return (await connect(i.spaceId)).api.addTask(i.title, i.scheduleDate, i.deadlineDate, i.date);
}
