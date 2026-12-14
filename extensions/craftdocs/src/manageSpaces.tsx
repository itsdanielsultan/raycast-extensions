import { Action, ActionPanel, Color, Form, Icon, List, useNavigation } from "@raycast/api";
import { usePromise } from "@raycast/utils";
import { connections, changeSpace, Session } from "./core/spaces";
import { Failure, Refresh, Settings, success, useSave } from "./ui/shared";

function Rename({ s, refresh }: { s: Session; refresh: () => unknown }) {
  const { pop } = useNavigation();
  const { saving, run } = useSave();
  return (
    <Form
      isLoading={saving}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Save Display Name"
            icon={Icon.Pencil}
            onSubmit={({ name }: { name: string }) =>
              run(async () => {
                await changeSpace(s.space.id, { name });
                pop();
                void refresh();
              })
            }
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="name"
        title="Display Name"
        defaultValue={s.label}
        placeholder={s.space.name}
        info="Only used in Raycast. Clear this field to restore the Craft name."
      />
    </Form>
  );
}
export default function ManageSpaces() {
  const { data, error, isLoading, revalidate } = usePromise(connections);
  const { saving, run } = useSave();
  return (
    <List isLoading={isLoading || saving} searchBarPlaceholder="Filter connected Spaces">
      {error ? <Failure error={error} retry={revalidate} /> : null}
      {data && !data.sessions.length && !data.errors.length ? (
        <List.EmptyView
          title="Connect Your First Space"
          description="Create an API connection in Craft → Imagine and paste its URL into extension preferences."
          icon={Icon.Plug}
          actions={
            <ActionPanel>
              <Settings />
              <Refresh run={revalidate} />
            </ActionPanel>
          }
        />
      ) : null}
      {data?.sessions.map((s) => {
        const active = data.active === s.space.id;
        const update = (patch: { activate?: boolean; enabled?: boolean }) =>
          run(async () => {
            await changeSpace(s.space.id, patch);
            await revalidate();
            await success("Space settings updated");
          });
        return (
          <List.Item
            key={s.space.id}
            title={s.label}
            subtitle={s.space.timezone}
            icon={active ? { source: Icon.CheckCircle, tintColor: Color.Green } : Icon.Building}
            accessories={[
              { text: "Connection " + s.slot },
              { tag: active ? "Active" : s.enabled ? "Enabled" : "Disabled" },
            ]}
            actions={
              <ActionPanel>
                {!active ? (
                  <Action title="Use This Space" icon={Icon.Check} onAction={() => update({ activate: true })} />
                ) : null}
                <Action.Push
                  title="Rename in Raycast"
                  icon={Icon.Pencil}
                  target={<Rename s={s} refresh={revalidate} />}
                />
                <Action.CopyToClipboard title="Copy Space ID" content={s.space.id} icon={Icon.CopyClipboard} />
                {!active ? (
                  <Action
                    title={s.enabled ? "Disable Space" : "Enable Space"}
                    icon={s.enabled ? Icon.EyeDisabled : Icon.Eye}
                    onAction={() => update({ enabled: !s.enabled })}
                  />
                ) : null}
                <Refresh run={revalidate} />
                <Settings />
              </ActionPanel>
            }
          />
        );
      })}
      {data?.errors.map((e) => (
        <List.Item
          key={e.slot}
          title={"Connection " + e.slot}
          subtitle={e.error}
          icon={{ source: Icon.Warning, tintColor: Color.Orange }}
          actions={
            <ActionPanel>
              <Settings />
              <Refresh run={revalidate} />
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}
