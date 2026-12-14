import { Action, Tool } from "@raycast/api";
import { connect } from "../core/spaces";
type Input = {
  /** HTTP method. */
  method: "GET" | "POST" | "PUT" | "DELETE";
  /** Relative resource path such as /blocks, /tasks or /folders. No host or query. */
  path: string;
  /** URL-encoded parameters such as id=BLOCK_ID. */
  query?: string;
  /** Request data encoded as a JSON string. */
  body?: string;
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export const confirmation: Tool.Confirmation<Input> = async (i) =>
  i.method === "GET"
    ? undefined
    : {
        message: `${i.method} ${i.path} in Craft?`,
        style: i.method === "DELETE" ? Action.Style.Destructive : Action.Style.Regular,
        info: [
          { name: "Space", value: (await connect(i.spaceId)).label },
          { name: "Query", value: i.query },
          { name: "Body", value: i.body },
        ],
      };
/** Read blocks by ID, edit or move blocks, update tasks, or manage collections and folders. GET /blocks?id=... returns structured blocks. PUT /tasks accepts tasksToUpdate with id and nested taskInfo. */
export default async function resource(i: Input) {
  if (!/^\/(tasks|blocks|collections|documents|folders|comments|reminders|whiteboards|connection)(\/|$)/.test(i.path))
    throw new Error("Choose a Craft resource.");
  const s = await connect(i.spaceId);
  return s.api.request(
    i.method,
    i.path,
    Object.fromEntries(new URLSearchParams(i.query)),
    i.body && i.method !== "GET" ? JSON.parse(i.body) : undefined,
  );
}
