import { connect } from "../core/spaces";
type Input = {
  /** Task list to read. Active includes due and overdue tasks. */
  scope: "inbox" | "active" | "upcoming" | "logbook" | "all";
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export default async function list(i: Input) {
  return (await connect(i.spaceId)).api.tasks(i.scope);
}
