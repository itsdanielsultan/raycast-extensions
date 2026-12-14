import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { useState } from "react";
import { Scope, Task } from "../core/api";
import { day, excerpt, offset, preview } from "../core/dates";
import { Session } from "../core/spaces";
import { Failure, OpenBlock, Refresh, success, useSave } from "./shared";
import { Capture, TaskForm } from "./forms";
import { Reader } from "./documents";

function TaskRow({
  s,
  task,
  refresh,
  detail = false,
}: {
  s: Session;
  task: Task;
  refresh: () => unknown;
  detail?: boolean;
}) {
  const { run, saving } = useSave();
  const done = task.taskInfo.state !== "todo";
  const due = task.taskInfo.deadlineDate;
  const planned = task.taskInfo.scheduleDate;
  const change = (changes: Parameters<typeof s.api.updateTask>[1], title: string) =>
    run(async () => {
      await s.api.updateTask(task.id, changes);
      await success(title);
      await refresh();
    });
  const location = task.location?.title || task.location?.date || "Inbox";
  return (
    <List.Item
      title={excerpt(task.markdown) || "Untitled task"}
      subtitle={detail ? undefined : location}
      icon={saving ? Icon.Clock : done ? { source: Icon.CheckCircle, tintColor: Color.Green } : Icon.Circle}
      accessories={[
        ...(planned ? [{ icon: Icon.Calendar, text: planned }] : []),
        ...(due
          ? [{ tag: { value: "Due " + due, color: due < day() && !done ? Color.Red : Color.SecondaryText } }]
          : []),
      ]}
      detail={
        detail ? (
          <List.Item.Detail
            markdown={preview(task.markdown)}
            metadata={
              <List.Item.Detail.Metadata>
                <List.Item.Detail.Metadata.Label title="Space" text={s.label} />
                <List.Item.Detail.Metadata.Label title="Location" text={location} />
                <List.Item.Detail.Metadata.Label title="Status" text={task.taskInfo.state} />
                <List.Item.Detail.Metadata.Label title="Scheduled" text={planned || "—"} />
                <List.Item.Detail.Metadata.Label title="Deadline" text={due || "—"} />
              </List.Item.Detail.Metadata>
            }
          />
        ) : undefined
      }
      actions={
        <ActionPanel>
          <Action
            title={done ? "Reopen Task" : "Complete Task"}
            icon={done ? Icon.Circle : Icon.CheckCircle}
            onAction={() => change({ state: done ? "todo" : "done" }, done ? "Task reopened" : "Task completed")}
          />
          <OpenBlock s={s} id={task.id} />
          {!done ? (
            <Action.Push
              title="Edit Dates"
              icon={Icon.Calendar}
              target={<TaskForm task={task} s={s} refresh={refresh} />}
            />
          ) : null}
          {!done ? (
            <Action
              title="Schedule for Tomorrow"
              icon={Icon.ArrowRight}
              shortcut={{ modifiers: ["cmd", "shift"], key: "t" }}
              onAction={() => change({ scheduleDate: day(offset(1)) }, "Scheduled for tomorrow")}
            />
          ) : null}
          <Action.Push
            title="Create Task"
            icon={Icon.Plus}
            shortcut={{ modifiers: ["cmd"], key: "n" }}
            target={<TaskForm s={s} refresh={refresh} />}
          />
          <Action.CopyToClipboard title="Copy Task" icon={Icon.CopyClipboard} content={task.markdown} />
          <Refresh run={refresh} />
        </ActionPanel>
      }
    />
  );
}
export function Tasks({ s }: { s: Session }) {
  const [scope, setScope] = useState<Scope>("inbox");
  const { data, error, isLoading, revalidate } = usePromise(
    async (scope: Scope) => ({ scope, rows: await s.api.tasks(scope) }),
    [scope],
  );
  const tasks = data?.scope === scope ? data.rows : [];
  return (
    <List
      isLoading={isLoading}
      searchBarPlaceholder={"Filter tasks in " + s.label}
      searchBarAccessory={
        <List.Dropdown tooltip="Task list" value={scope} onChange={(v) => setScope(v as Scope)}>
          {Object.entries({
            inbox: "Inbox",
            active: "Due & Overdue",
            upcoming: "Upcoming",
            logbook: "Logbook",
            all: "All Tasks",
          }).map(([id, title]) => (
            <List.Dropdown.Item title={title} key={id} value={id} />
          ))}
        </List.Dropdown>
      }
    >
      {error ? (
        <Failure error={error} retry={revalidate} />
      ) : (
        <List.EmptyView
          icon={Icon.CheckCircle}
          title="No Tasks Here"
          actions={
            <ActionPanel>
              <Action.Push icon={Icon.Plus} title="Create Task" target={<TaskForm s={s} refresh={revalidate} />} />
              <Refresh run={revalidate} />
            </ActionPanel>
          }
        />
      )}
      {!error ? tasks.map((t) => <TaskRow key={t.id} s={s} task={t} refresh={revalidate} />) : null}
    </List>
  );
}

export function Agenda({ s }: { s: Session }) {
  const date = day();
  const note = usePromise(async (date: string) => s.api.read({ date }), [date]);
  const active = usePromise(async () => s.api.tasks("active"));
  const upcoming = usePromise(async () => s.api.tasks("upcoming"));
  const refresh = () => Promise.all([note.revalidate(), active.revalidate(), upcoming.revalidate()]);
  const next = upcoming.data?.filter((t) => (t.taskInfo.scheduleDate || t.taskInfo.deadlineDate) === day(offset(1)));
  const noteText = note.error
    ? note.error.message
    : note.data?.trim()
      ? preview(note.data)
      : note.isLoading
        ? ""
        : "_No text yet. Add your first entry._";
  return (
    <List
      isShowingDetail
      isLoading={note.isLoading || active.isLoading || upcoming.isLoading}
      searchBarPlaceholder={"Today in " + s.label}
    >
      <List.Section title={s.label}>
        <List.Item
          title="Daily Note"
          icon={Icon.Calendar}
          subtitle={date}
          detail={<List.Item.Detail markdown={noteText} />}
          actions={
            <ActionPanel>
              <Action.Push title="Add to Daily Note" icon={Icon.Plus} target={<Capture s={s} refresh={refresh} />} />
              <Action.Push
                title="Create Task for Today"
                icon={Icon.CheckCircle}
                target={<TaskForm s={s} schedule={new Date()} refresh={refresh} />}
              />
              <Action.Push title="Read Daily Note" icon={Icon.Book} target={<Reader s={s} target={{ date }} />} />
              <Action.Push title="Manage Tasks" icon={Icon.List} target={<Tasks s={s} />} />
              <Refresh run={refresh} />
            </ActionPanel>
          }
        />
      </List.Section>
      {[
        { name: "Due & Overdue", tasks: active.data, error: active.error },
        { name: "Tomorrow", tasks: next, error: upcoming.error },
      ].map((group) => (
        <List.Section key={group.name} title={group.name} subtitle={group.tasks?.length.toString()}>
          {group.error ? (
            <List.Item
              title="Tasks Unavailable"
              icon={Icon.Warning}
              detail={<List.Item.Detail markdown={group.error.message} />}
              actions={
                <ActionPanel>
                  <Refresh run={refresh} />
                </ActionPanel>
              }
            />
          ) : group.tasks?.length === 0 ? (
            <List.Item
              title="No Tasks Due"
              icon={{ source: Icon.CheckCircle, tintColor: Color.Green }}
              actions={
                <ActionPanel>
                  <Action.Push
                    title="Create Task"
                    icon={Icon.Plus}
                    target={<TaskForm s={s} schedule={offset(group.name === "Tomorrow" ? 1 : 0)} refresh={refresh} />}
                  />
                  <Refresh run={refresh} />
                </ActionPanel>
              }
            />
          ) : (
            group.tasks?.map((t) => <TaskRow key={t.id} s={s} task={t} refresh={refresh} detail />)
          )}
        </List.Section>
      ))}
    </List>
  );
}
