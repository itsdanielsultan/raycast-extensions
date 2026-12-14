import { Action, ActionPanel, Detail, Icon, List, getPreferenceValues } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { useState } from "react";
import { Doc, link, Target } from "../core/api";
import { excerpt, preview } from "../core/dates";
import { pin, pins, Session } from "../core/spaces";
import { Failure, OpenBlock, Refresh, Retry, success, useSave } from "./shared";
import { Capture, NewDocument } from "./forms";

type Props = { s: Session };
export function Reader({ s, target, doc }: { s: Session; target: Target; doc?: Doc }) {
  const { data, error, isLoading, revalidate } = usePromise(async (target: Target) => s.api.read(target), [target]);
  const date = "date" in target ? new Date(target.date + "T12:00:00") : undefined;
  return (
    <Detail
      isLoading={isLoading}
      markdown={
        error
          ? `# Could Not Read Note\n\n${error.message}`
          : preview(data ?? "") || (isLoading ? "" : "_No text in this note._")
      }
      actions={
        error ? (
          <Retry retry={revalidate} />
        ) : (
          <ActionPanel>
            <Action.Push
              title={doc ? "Add to Document" : "Add to Daily Note"}
              icon={Icon.Plus}
              target={<Capture s={s} date={date} doc={doc} refresh={revalidate} />}
            />
            {doc ? <OpenBlock s={s} id={doc.id} /> : null}
            {data ? <Action.CopyToClipboard title="Copy Markdown" content={data} icon={Icon.CopyClipboard} /> : null}
            <Refresh run={revalidate} />
          </ActionPanel>
        )
      }
    />
  );
}

type Hit = Doc & { snippet?: string; blockId?: string };
function DocumentRow({
  s,
  doc,
  pinned,
  refresh,
  detail = false,
}: {
  s: Session;
  doc: Hit;
  pinned: boolean;
  refresh: () => unknown;
  detail?: boolean;
}) {
  const { run } = useSave();
  const title = doc.title || "Untitled";
  const id = doc.blockId || doc.id;
  return (
    <List.Item
      title={title}
      icon={pinned ? Icon.Star : doc.dailyNoteDate ? Icon.Calendar : Icon.Document}
      subtitle={detail ? undefined : doc.dailyNoteDate}
      accessories={doc.lastModifiedAt && !detail ? [{ text: doc.lastModifiedAt.slice(0, 10) }] : []}
      detail={detail ? <List.Item.Detail markdown={preview(doc.snippet || "# " + title)} /> : undefined}
      actions={
        <ActionPanel>
          <OpenBlock s={s} id={id} />
          <Action.Push
            title="Read Document"
            icon={Icon.Book}
            target={<Reader s={s} doc={doc} target={{ pageId: doc.id }} />}
          />
          <Action.Push
            title="Add to Document"
            icon={Icon.Plus}
            shortcut={{ modifiers: ["cmd"], key: "e" }}
            target={<Capture s={s} doc={doc} refresh={refresh} />}
          />
          <Action
            title={pinned ? "Unpin Document" : "Pin Document"}
            icon={pinned ? Icon.StarDisabled : Icon.Star}
            shortcut={{ modifiers: ["cmd", "shift"], key: "p" }}
            onAction={() =>
              run(async () => {
                await pin(s.space.id, doc, !pinned);
                void refresh();
                await success(pinned ? "Unpinned" : "Pinned");
              })
            }
          />
          <Action.CopyToClipboard title="Copy Craft Link" icon={Icon.Link} content={link(s.space.id, id)} />
          <Action.CopyToClipboard title="Copy Document ID" icon={Icon.CopyClipboard} content={doc.id} />
          <Refresh run={refresh} />
        </ActionPanel>
      }
    />
  );
}
export function Documents({
  s,
  mode,
  folder,
}: {
  s: Session;
  mode: "search" | "pinned" | "folder" | "unsorted";
  folder?: Doc;
}) {
  const [query, setQuery] = useState("");
  const detail = mode === "search" && getPreferenceValues<Preferences.Search>().useDetailedView;
  const search = mode === "search";
  const term = query.trim();
  const { data, error, isLoading, revalidate } = usePromise(
    async (term: string, mode: string, folderId?: string) => {
      const saved = await pins(s.space.id);
      let docs: Hit[];
      if (mode === "pinned") docs = saved;
      else if (mode === "folder" && folderId) docs = await s.api.documents({ folderId });
      else if (mode === "unsorted") docs = await s.api.documents({ location: "unsorted" });
      else if (!term) docs = await s.api.recent();
      else
        docs = (await s.api.search(term)).map((m) => ({
          id: m.documentId,
          title: excerpt(m.markdown) || "Matching document",
          snippet: m.markdown,
          blockId: m.blockIds?.[0],
          lastModifiedAt: m.lastModifiedAt,
        }));
      return { docs, saved, term };
    },
    [term, mode, folder?.id],
  );
  const rows = data?.term === term ? data.docs : [];
  const create = (
    <Action.Push
      icon={Icon.NewDocument}
      title="Create Document"
      target={
        <NewDocument s={s} title={term} folder={folder && { id: folder.id, name: folder.title }} refresh={revalidate} />
      }
    />
  );
  return (
    <List
      isLoading={isLoading}
      isShowingDetail={Boolean(detail && rows.length)}
      filtering={!search}
      throttle={search}
      onSearchTextChange={search ? setQuery : undefined}
      searchBarPlaceholder={search ? "Search documents and blocks in " + s.label : "Filter documents"}
    >
      {error ? (
        <Failure error={error} retry={revalidate} />
      ) : !rows.length && !isLoading ? (
        <List.EmptyView
          icon={Icon.Document}
          title={mode === "pinned" ? "No Pinned Documents" : "No Documents Found"}
          description={
            mode === "pinned"
              ? "Pin a document from Search Blocks with ⇧⌘P."
              : "Create a document or try another search."
          }
          actions={
            <ActionPanel>
              {mode !== "pinned" ? create : null}
              <Refresh run={revalidate} />
            </ActionPanel>
          }
        />
      ) : null}
      {!error && rows.length ? (
        <List.Section
          title={search ? (term ? "Matches" : "Edited in the Last Two Weeks") : folder?.title || s.label}
          subtitle={s.label}
        >
          {rows.map((d) => (
            <DocumentRow
              key={d.id}
              s={s}
              doc={d}
              pinned={!!data?.saved.some((x) => x.id === d.id)}
              refresh={revalidate}
              detail={detail}
            />
          ))}
        </List.Section>
      ) : null}
      {!error && rows.length && mode !== "pinned" ? (
        <List.Item
          icon={Icon.NewDocument}
          title={term ? "Create “" + term + "”" : "Create Document"}
          actions={<ActionPanel>{create}</ActionPanel>}
        />
      ) : null}
    </List>
  );
}

export function Folders({ s }: Props) {
  const { data, isLoading, error, revalidate } = usePromise(async () => s.api.folders());
  const rows: { id: string; name: string; documentCount?: number }[] = [];
  function flatten(folders: NonNullable<typeof data>, parent = "") {
    for (const f of folders) {
      const name = parent + f.name;
      rows.push({ ...f, name });
      if (f.folders) flatten(f.folders, name + " / ");
    }
  }
  flatten(data ?? []);
  return (
    <List isLoading={isLoading} searchBarPlaceholder={"Browse " + s.label}>
      {error ? <Failure error={error} retry={revalidate} /> : null}
      {data ? (
        <List.Item
          title="Unsorted"
          icon={Icon.Tray}
          actions={
            <ActionPanel>
              <Action.Push title="View Documents" icon={Icon.Folder} target={<Documents s={s} mode="unsorted" />} />
              <Refresh run={revalidate} />
            </ActionPanel>
          }
        />
      ) : null}
      {rows
        .filter((f) => f.id && !["unsorted", "trash", "templates", "daily_notes"].includes(f.id))
        .map((f) => (
          <List.Item
            key={f.id}
            title={f.name}
            icon={Icon.Folder}
            accessories={[{ text: String(f.documentCount ?? "") }]}
            actions={
              <ActionPanel>
                <Action.Push
                  title="View Documents"
                  icon={Icon.Folder}
                  target={<Documents s={s} folder={{ id: f.id, title: f.name }} mode="folder" />}
                />
                <Action.Push
                  title="Create Document Here"
                  icon={Icon.NewDocument}
                  target={<NewDocument s={s} folder={f} refresh={revalidate} />}
                />
                <Refresh run={revalidate} />
              </ActionPanel>
            }
          />
        ))}
    </List>
  );
}
