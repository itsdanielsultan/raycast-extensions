import { Color, Icon, LaunchType, MenuBarExtra, launchCommand, open } from "@raycast/api";
import { showFailureToast, usePromise } from "@raycast/utils";
import { Assignment, Issue, getAssignmentGroup, getAssignments } from "./api/classroom";
import { google, isTeacher, withAuthUser } from "./api/googleAuth";
import { formatDateTime } from "./helpers/formatters";
import { getHiddenCourseIds } from "./settings/hiddenCourses";

async function load() {
  const tokens = await google.client.getTokens();
  // A menu-bar refresh must leave browser authorization to Connect Account.
  if (!tokens?.accessToken || tokens.isExpired()) return;
  await google.onAuthorize?.({ token: tokens.accessToken, idToken: tokens.idToken, type: "oauth" });
  const issues: Issue[] = [];
  const assignments = await getAssignments({ hiddenCourseIds: await getHiddenCourseIds(), issues });
  const now = Date.now();
  const ordered = assignments
    .filter((item) => item.dueDate)
    .sort((a, b) => Date.parse(a.dueDate!) - Date.parse(b.dueDate!));
  return {
    issues,
    pastDue: ordered.filter((item) => getAssignmentGroup(item, now) === "missing").reverse(),
    upcoming: ordered.filter((item) => getAssignmentGroup(item, now) === "dueSoon"),
  };
}

async function openAssignment(url: string) {
  try {
    await open(withAuthUser(url));
  } catch (error) {
    await showFailureToast(error, { title: "Could Not Open Assignment" });
  }
}

async function openClassroomCommand(name: "connect" | "show-assignments") {
  try {
    await launchCommand({ name, type: LaunchType.UserInitiated });
  } catch (error) {
    await showFailureToast(error, { title: "Could Not Open Classroom Command" });
  }
}

function assignmentItem(item: Assignment) {
  return (
    <MenuBarExtra.Item
      key={`${item.courseId}-${item.id}`}
      title={item.title}
      subtitle={`${item.course.name} · ${formatDateTime(new Date(item.dueDate!))}`}
      onAction={() => openAssignment(item.url)}
    />
  );
}

export default function DueSoon() {
  const { data, error, isLoading, revalidate } = usePromise(load, [], { onError: () => undefined });
  const overdueLabel = isTeacher ? "Past Due" : "Missing";
  const incomplete = Boolean(data?.issues.length);
  const count = (data?.pastDue.length ?? 0) + (data?.upcoming.length ?? 0);
  const icon = {
    source: Icon.Book,
    tintColor: incomplete || error ? Color.Orange : data?.pastDue.length ? Color.Red : undefined,
  };
  return (
    <MenuBarExtra
      icon={icon}
      isLoading={isLoading}
      title={count ? String(count) : undefined}
      tooltip="Classroom Due Soon"
    >
      {!isLoading && error && (
        <MenuBarExtra.Item
          title="Could Not Load Coursework"
          subtitle={error.message}
          icon={Icon.Warning}
          onAction={revalidate}
        />
      )}
      {!isLoading && (!data || error) && (
        <MenuBarExtra.Item
          title="Connect Google Classroom…"
          icon={Icon.Person}
          onAction={() => openClassroomCommand("connect")}
        />
      )}
      {incomplete && (
        <MenuBarExtra.Item title="Some Courses Could Not Load" icon={Icon.Warning} onAction={revalidate} />
      )}
      {!!data?.pastDue.length && (
        <MenuBarExtra.Section title={overdueLabel}>
          {data.pastDue.slice(0, 10).map(assignmentItem)}
        </MenuBarExtra.Section>
      )}
      {!!data?.upcoming.length && (
        <MenuBarExtra.Section title="Due in the Next 7 Days">
          {data.upcoming.slice(0, 15).map(assignmentItem)}
        </MenuBarExtra.Section>
      )}
      {data && !count && !incomplete && !error && <MenuBarExtra.Item title="All Caught Up" icon={Icon.CheckCircle} />}
      <MenuBarExtra.Section>
        <MenuBarExtra.Item
          title="Show Assignments…"
          icon={Icon.List}
          onAction={() => openClassroomCommand("show-assignments")}
        />
      </MenuBarExtra.Section>
    </MenuBarExtra>
  );
}
