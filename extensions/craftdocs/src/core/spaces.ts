import { getPreferenceValues, LocalStorage } from "@raycast/api";
import { Craft, CraftError, Doc, Space } from "./api";

export type Session = { api: Craft; space: Space; label: string; enabled: boolean; slot: number };
type Settings = { active?: string; names: Record<string, string>; disabled: string[] };
const key = "craft.api.spaces.v1";
async function settings(): Promise<Settings> {
  const raw = await LocalStorage.getItem<string>(key);
  return raw ? JSON.parse(raw) : { names: {}, disabled: [] };
}
export async function connections() {
  const p = getPreferenceValues<Preferences>();
  const options = [
    [p.apiUrl, p.apiKey],
    [p.apiUrl2, p.apiKey2],
    [p.apiUrl3, p.apiKey3],
  ];
  const config = await settings();
  const results = await Promise.all(
    options.map(async ([url, key], i) => {
      if (!url?.trim()) return;
      const api = new Craft({ url, key });
      try {
        const space = await api.space();
        return {
          api,
          space,
          label: config.names[space.id] || space.name,
          enabled: !config.disabled.includes(space.id),
          slot: i + 1,
        };
      } catch (e) {
        return { slot: i + 1, error: e instanceof CraftError ? e.message : "Connection failed." };
      }
    }),
  );
  const sessions: Session[] = [],
    errors: { slot: number; error: string }[] = [];
  for (const x of results) {
    if (!x) continue;
    if (x.error !== undefined) errors.push(x);
    else if (sessions.some((s) => s.space.id === x.space.id))
      errors.push({ slot: x.slot, error: "Duplicate Space. Only the first connection is used." });
    else sessions.push(x);
  }
  const active = config.active ?? sessions.find((s) => s.slot === 1)?.space.id;
  return { sessions, errors, active };
}
export async function connect(spaceId?: string) {
  const { sessions, errors, active } = await connections();
  const match = sessions.find((s) => s.enabled && s.space.id === (spaceId || active));
  if (!match)
    throw new CraftError(
      errors[0]?.error || "Configure your Craft API URL in preferences, then choose an active Space in Manage Spaces.",
    );
  return match;
}
export async function changeSpace(spaceId: string, patch: { enabled?: boolean; name?: string; activate?: boolean }) {
  const { sessions, active } = await connections();
  const entry = sessions.find((s) => s.space.id === spaceId);
  if (!entry) throw new CraftError("Space unavailable. Check the configured connections.");
  if (patch.enabled === false && (spaceId === active || patch.activate))
    throw new CraftError("Select a different active Space first.");
  const config = await settings();
  if (patch.name !== undefined) config.names[spaceId] = patch.name.trim();
  if (patch.enabled !== undefined || patch.activate) {
    config.disabled = config.disabled.filter((id) => id !== spaceId);
    if (patch.enabled === false) config.disabled.push(spaceId);
  }
  if (patch.activate) config.active = spaceId;
  await LocalStorage.setItem(key, JSON.stringify(config));
}
function pinKey(id: string) {
  return "craft.api.pins." + id;
}
export async function pins(spaceId: string): Promise<Doc[]> {
  return JSON.parse((await LocalStorage.getItem<string>(pinKey(spaceId))) || "[]");
}
export async function pin(spaceId: string, doc: Doc, add: boolean) {
  const rest = (await pins(spaceId)).filter((d) => d.id !== doc.id);
  if (add) rest.unshift({ id: doc.id, title: doc.title });
  await LocalStorage.setItem(pinKey(spaceId), JSON.stringify(rest));
}
