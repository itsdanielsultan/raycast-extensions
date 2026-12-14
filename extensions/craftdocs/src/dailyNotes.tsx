import { Action, ActionPanel, Icon, List, getPreferenceValues, open } from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import { useState } from "react";
import { day, offset, resolveDate } from "./core/dates";
import { Session } from "./core/spaces";
import { Workspace } from "./ui/shared";
import { Reader } from "./ui/documents";
import { Capture } from "./ui/forms";

function Days({ s }: { s: Session }) {
  const [text, set] = useState("");
  const parsed = resolveDate(text);
  const days = text.trim() ? (parsed ? [parsed] : []) : [0, -1, 1, -2, -3, -4, -5, -6, -7].map((n) => offset(n));
  return (
    <List filtering={false} onSearchTextChange={set} searchBarPlaceholder="Today, last Monday, 2026-12-31…">
      <List.EmptyView title="Try Another Date" description="Enter a phrase or a date in YYYY-MM-DD format." />
      <List.Section title={s.label}>
        {days.map((date) => {
          const iso = day(date);
          const label =
            iso === day()
              ? "Today"
              : iso === day(offset(-1))
                ? "Yesterday"
                : iso === day(offset(1))
                  ? "Tomorrow"
                  : date.toLocaleDateString(undefined, { weekday: "long" });
          return (
            <List.Item
              key={iso}
              title={label}
              subtitle={iso}
              icon={Icon.Calendar}
              actions={
                <ActionPanel>
                  <Action
                    title="Open in Craft"
                    icon={Icon.ArrowRight}
                    onAction={async () => {
                      try {
                        await open(
                          "craftdocs://openByQuery?" + new URLSearchParams({ query: iso, spaceId: s.space.id }),
                          getPreferenceValues<Preferences>().application,
                        );
                      } catch {
                        await showFailureToast(new Error("Check your Craft installation."), {
                          title: "Could Not Open Note",
                        });
                      }
                    }}
                  />
                  <Action.Push
                    title="Read Daily Note"
                    icon={Icon.Book}
                    target={<Reader s={s} target={{ date: iso }} />}
                  />
                  <Action.Push title="Add to Daily Note" icon={Icon.Plus} target={<Capture s={s} date={date} />} />
                </ActionPanel>
              }
            />
          );
        })}
      </List.Section>
    </List>
  );
}
export default function DailyNotes() {
  return <Workspace>{(s) => <Days s={s} />}</Workspace>;
}
