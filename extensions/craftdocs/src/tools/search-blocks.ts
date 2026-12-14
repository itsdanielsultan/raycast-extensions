import { connections } from "../core/spaces";
import { link } from "../core/api";
type Input = {
  /** Search text, or empty for recent documents. */
  query: string;
  /** Space ID or omit to search all enabled Spaces. */
  spaceId?: string;
};
export default async function search(i: Input) {
  const { sessions } = await connections();
  const enabled = sessions.filter((s) => s.enabled && (!i.spaceId || s.space.id === i.spaceId));
  if (!enabled.length) throw new Error("Check your connections in Manage Spaces.");
  return (
    await Promise.all(
      enabled.map(async (s) => {
        const hits = i.query.trim()
          ? await s.api.search(i.query)
          : (await s.api.recent()).slice(0, 20).map((d) => ({ documentId: d.id, markdown: d.title, blockIds: [d.id] }));
        return hits.map((h) => ({
          spaceId: s.space.id,
          space: s.label,
          documentId: h.documentId,
          content: h.markdown,
          blockIds: h.blockIds,
          url: link(s.space.id, h.documentId),
        }));
      }),
    )
  ).flat();
}
