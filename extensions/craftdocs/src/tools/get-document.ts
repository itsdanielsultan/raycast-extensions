import { day } from "../core/dates";
import { connect } from "../core/spaces";
type Input = {
  /** Document ID from search-blocks. Omit for a Daily Note. */
  documentId?: string;
  /** Daily Note date in YYYY-MM-DD format. Defaults to today. */
  dailyNoteDate?: string;
  /** Craft Space ID. Defaults to the active Space. */
  spaceId?: string;
};
export default async function read(i: Input) {
  const s = await connect(i.spaceId);
  const markdown = await s.api.read(i.documentId ? { pageId: i.documentId } : { date: i.dailyNoteDate || day() });
  return { spaceId: s.space.id, markdown: markdown.slice(0, 50000), truncated: markdown.length > 50000 };
}
