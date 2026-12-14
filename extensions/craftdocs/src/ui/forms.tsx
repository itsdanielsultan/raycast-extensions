import {
  Action,
  ActionPanel,
  Clipboard,
  Form,
  getPreferenceValues,
  Icon,
  popToRoot,
  showHUD,
  useNavigation,
} from "@raycast/api";
import { useState } from "react";
import { Doc, PartialDocument, Task } from "../core/api";
import { Session } from "../core/spaces";
import { dailyText, day, required } from "../core/dates";
import { success, useSave } from "./shared";

type Props = { s: Session; refresh?: () => unknown };
function useFinish(refresh?: () => unknown) {
  const { pop } = useNavigation();
  return async (title: string) => {
    if (refresh) {
      pop();
      void refresh();
      await success(title);
    } else {
      await popToRoot();
      await showHUD(title);
    }
  };
}
function Destination({ s, detail }: { s: Session; detail: string }) {
  return <Form.Description title="Destination" text={s.label + "  /  " + detail} />;
}
function Position() {
  return (
    <Form.Dropdown
      id="position"
      title="Position"
      defaultValue={getPreferenceValues<Preferences>().appendPosition === "beginning" ? "start" : "end"}
    >
      <Form.Dropdown.Item value="end" title="At the End" icon={Icon.ArrowDown} />
      <Form.Dropdown.Item value="start" title="At the Beginning" icon={Icon.ArrowUp} />
    </Form.Dropdown>
  );
}
type NoteValues = { content: string; date: Date | null; task: boolean; position: "start" | "end" };
export function Capture({
  s,
  date = new Date(),
  doc,
  refresh,
  initial,
}: Props & { date?: Date; doc?: Doc; initial?: string }) {
  const { saving, run } = useSave();
  const finish = useFinish(refresh);
  const submit = (values: NoteValues) =>
    run(async () => {
      const p = getPreferenceValues<Preferences>();
      if (!doc && !values.date) throw new Error("Choose a Daily Note date.");
      const content = doc ? required(values.content) : dailyText(values.content, values.task, p);
      if (!doc && p.backup) await Clipboard.copy(content);
      await s.api.append(doc ? { pageId: doc.id } : { date: day(values.date!) }, content, values.position);
      await finish(doc ? "Added to document" : "Saved to Daily Note");
    });
  return (
    <Form
      enableDrafts
      isLoading={saving}
      actions={
        <ActionPanel>
          <Action.SubmitForm icon={Icon.Plus} title={doc ? "Add to Document" : "Add to Daily Note"} onSubmit={submit} />
        </ActionPanel>
      }
    >
      {initial ? (
        <Form.Description
          title="Check Craft First"
          text="The document was created. Verify what was saved before adding the text below."
        />
      ) : null}
      <Form.TextArea
        defaultValue={initial}
        id="content"
        title="Content"
        placeholder="Write or paste Markdown…"
        autoFocus
      />
      {!doc ? (
        <Form.DatePicker id="date" title="Daily Note" type={Form.DatePicker.Type.Date} defaultValue={date} />
      ) : null}
      {!doc ? <Form.Checkbox id="task" label="Add as an unchecked task" /> : null}
      <Position />
      <Destination s={s} detail={doc?.title || "Daily Notes"} />
    </Form>
  );
}

export function NewDocument({
  s,
  title = "",
  folder,
  refresh,
}: Props & { title?: string; folder?: { id: string; name: string } }) {
  const finish = useFinish(refresh);
  const { saving, run } = useSave();
  const [partial, setPartial] = useState<{ doc: Doc; body: string }>();
  if (partial) return <Capture s={s} doc={partial.doc} initial={partial.body} refresh={refresh} />;
  return (
    <Form
      isLoading={saving}
      enableDrafts
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Create Document"
            icon={Icon.NewDocument}
            onSubmit={({ title, body }: { title: string; body: string }) =>
              run(async () => {
                try {
                  await s.api.create(title, body, folder?.id);
                } catch (e) {
                  if (e instanceof PartialDocument) {
                    setPartial({ doc: e.doc, body });
                    void refresh?.();
                  }
                  throw e;
                }
                await finish("Created document");
              })
            }
          />
        </ActionPanel>
      }
    >
      <Form.TextField id="title" title="Title" defaultValue={title} placeholder="Project outline" />
      <Form.TextArea id="body" title="Content" placeholder="Optional Markdown…" />
      <Destination s={s} detail={folder?.name || "Unsorted"} />
    </Form>
  );
}

type TaskValues = { title: string; scheduled: Date | null; deadline: Date | null; note: Date | null };
export function TaskForm({ s, task, refresh, schedule }: Props & { task?: Task; schedule?: Date }) {
  const finish = useFinish(refresh);
  const { saving, run } = useSave();
  const [daily, setDaily] = useState(false);
  const date = (iso?: string) => (iso ? new Date(iso + "T12:00:00") : undefined);
  return (
    <Form
      isLoading={saving}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title={task ? "Update Dates" : "Create Task"}
            icon={Icon.CheckCircle}
            onSubmit={(v: TaskValues) =>
              run(async () => {
                const scheduled = v.scheduled ? day(v.scheduled) : null,
                  deadline = v.deadline ? day(v.deadline) : null;
                if (task) await s.api.updateTask(task.id, { scheduleDate: scheduled, deadlineDate: deadline });
                else {
                  if (daily && !v.note) throw new Error("Choose a Daily Note date.");
                  await s.api.addTask(
                    v.title,
                    scheduled ?? undefined,
                    deadline ?? undefined,
                    daily ? day(v.note!) : undefined,
                  );
                }
                await finish(task ? "Updated task dates" : "Created task");
              })
            }
          />
        </ActionPanel>
      }
    >
      {task ? (
        <Form.Description title="Task" text={task.markdown} />
      ) : (
        <Form.TextField id="title" title="Task" placeholder="What needs doing?" />
      )}
      <Form.DatePicker
        id="scheduled"
        title="Scheduled"
        type={Form.DatePicker.Type.Date}
        defaultValue={date(task?.taskInfo.scheduleDate) ?? schedule}
      />
      <Form.DatePicker
        id="deadline"
        title="Deadline"
        type={Form.DatePicker.Type.Date}
        defaultValue={date(task?.taskInfo.deadlineDate)}
      />
      {!task ? <Form.Checkbox id="daily" label="Place in a Daily Note" value={daily} onChange={setDaily} /> : null}
      {daily ? (
        <Form.DatePicker id="note" title="Daily Note" type={Form.DatePicker.Type.Date} defaultValue={new Date()} />
      ) : null}
      <Destination s={s} detail={task ? "Existing task" : daily ? "Daily Notes" : "Inbox"} />
    </Form>
  );
}
