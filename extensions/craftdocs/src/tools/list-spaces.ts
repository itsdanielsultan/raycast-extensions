import { connections } from "../core/spaces";
/** List configured Craft Spaces and their status without credentials. */
export default async function list() {
  const { sessions, active, errors } = await connections();
  return {
    spaces: sessions.map((s) => ({
      spaceId: s.space.id,
      name: s.label,
      enabled: s.enabled,
      primary: s.space.id === active,
    })),
    errors,
  };
}
