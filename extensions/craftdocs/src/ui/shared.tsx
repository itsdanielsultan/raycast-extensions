import {
  Action,
  ActionPanel,
  Detail,
  getPreferenceValues,
  Icon,
  List,
  open,
  openExtensionPreferences,
  showToast,
  Toast,
} from "@raycast/api";
import { showFailureToast, usePromise } from "@raycast/utils";
import { useRef, useState, type ReactNode } from "react";
import { CraftError, link } from "../core/api";
import { connect, Session } from "../core/spaces";

export function Settings() {
  return <Action icon={Icon.Gear} title="Open Extension Preferences" onAction={openExtensionPreferences} />;
}
export function Retry({ retry }: { retry: () => unknown }) {
  return (
    <ActionPanel>
      <Action
        title="Try Again"
        icon={Icon.ArrowClockwise}
        onAction={() => {
          void retry();
        }}
      />
      <Settings />
    </ActionPanel>
  );
}
export function Failure({ error, retry }: { error: Error; retry: () => unknown }) {
  return (
    <List.EmptyView
      icon={Icon.ExclamationMark}
      title="Could Not Load Craft"
      description={error.message}
      actions={<Retry retry={retry} />}
    />
  );
}
export function Workspace({ children }: { children: (s: Session) => ReactNode }) {
  const { data, error, revalidate, isLoading } = usePromise(async () => connect());
  if (data) return <>{children(data)}</>;
  return (
    <Detail
      isLoading={isLoading}
      markdown={
        error
          ? `# Connect Craft\n\n${error.message}\n\n1. Open **Imagine** in Craft and create an API connection. Choose **All Documents** for every feature, or **Daily Notes and Tasks** for a narrower connection.\n2. Paste the API URL and optional key into extension preferences.\n3. Use **Manage Spaces** to test or switch connections.`
          : ""
      }
      actions={
        <ActionPanel>
          <Settings />
          <Action icon={Icon.ArrowClockwise} title="Reconnect" onAction={() => void revalidate()} />
          <Action.OpenInBrowser
            title="Craft API Guide"
            icon={Icon.Book}
            url="https://support.craft.do/en/integrate/api"
          />
        </ActionPanel>
      }
    />
  );
}
export function useSave() {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    try {
      await fn();
    } catch (e) {
      await showFailureToast(
        e instanceof CraftError ? e : new Error(e instanceof Error ? e.message : "Check Craft before retrying."),
        { title: "Could Not Complete Action" },
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { saving, run };
}
export const success = (title: string) => showToast({ style: Toast.Style.Success, title });
export function OpenBlock({ s, id }: { s: Session; id: string }) {
  return (
    <Action
      icon={Icon.ArrowRight}
      title="Open in Craft"
      onAction={async () => {
        try {
          await open(link(s.space.id, id), getPreferenceValues<Preferences>().application);
        } catch {
          await showFailureToast(new Error("Choose an installed Craft application in preferences."), {
            title: "Could Not Open Craft",
          });
        }
      }}
    />
  );
}
export function Refresh({ run }: { run: () => unknown }) {
  return (
    <Action
      icon={Icon.ArrowClockwise}
      title="Refresh"
      shortcut={{ modifiers: ["cmd"], key: "r" }}
      onAction={() => void run()}
    />
  );
}
