import { getPreferenceValues, Tool } from "@raycast/api";
import { day, dailyText } from "../core/dates";
import { connect } from "../core/spaces";
type Input = {
  /** Markdown for this entry. */
  content: string;
  /** Daily Note date in YYYY-MM-DD format, default today. */
  date?: string;
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export const confirmation: Tool.Confirmation<Input> = async (i) => ({
  message: "Add to a Craft Daily Note?",
  info: [
    { name: "Space", value: (await connect(i.spaceId)).label },
    { name: "Date", value: i.date || day() },
    { name: "Content", value: i.content },
  ],
});
export default async function add(i: Input) {
  const p = getPreferenceValues<Preferences>();
  const s = await connect(i.spaceId);
  const now = new Date();
  return s.api.append(
    { date: i.date || day(now) },
    dailyText(i.content, false, p, now),
    p.appendPosition === "beginning" ? "start" : "end",
  );
}
