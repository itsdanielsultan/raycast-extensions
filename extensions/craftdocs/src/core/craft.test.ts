import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Craft, endpoint, PartialDocument, link } from "./api";
import { day, offset, resolveDate, validDay, dailyText, preview } from "./dates";
import { changeSpace, connect, connections, pin, pins } from "./spaces";
import resource, { confirmation } from "../tools/craft-api";
import listSpaces from "../tools/list-spaces";
import quick from "../addTask";
const { storage, preferences, hud, fail } = vi.hoisted(() => ({
  storage: new Map(),
  preferences: {} as Record<string, string>,
  hud: vi.fn(),
  fail: vi.fn(),
}));
vi.mock("@raycast/api", () => ({
  getPreferenceValues: () => preferences,
  showHUD: hud,
  Action: { Style: { Regular: "regular", Destructive: "destructive" } },
  LocalStorage: {
    getItem: async (k: string) => storage.get(k),
    setItem: async (k: string, v: string) => storage.set(k, v),
  },
}));
vi.mock("@raycast/utils", () => ({ showFailureToast: fail }));
const url = "https://connect.craft.do/links/test/api/v1";
const api = new Craft({ url, key: "example" });
const send = vi.fn<typeof fetch>();
const result = (x: unknown) => send.mockResolvedValueOnce(Response.json(x));
const space = (id = "A") => result({ space: { id, name: "Space " + id } });
const body = (i = 0) => JSON.parse(String(send.mock.calls[i][1]?.body));
beforeEach(() => {
  storage.clear();
  vi.clearAllMocks();
  send.mockReset();
  Object.keys(preferences).forEach((k) => delete preferences[k]);
  preferences.apiUrl = url;
  vi.stubGlobal("fetch", send);
});
afterEach(() => vi.unstubAllGlobals());

describe("connection boundaries", () => {
  it.each([
    "http://connect.craft.do/links/abc",
    "https://connect.craft.do.example.org/links/test",
    url + "?test=123",
    url + "#id",
    "https://connect.craft.do/links/test/mcp",
    "invalid",
  ])("rejects %s", (value) => expect(() => endpoint(value)).toThrow());
  it.each([url, url + "/blocks/", url.slice(0, -7)])("accepts %s", (value) => expect(endpoint(value)).toBe(url));
  it.each(["/../tasks", "/blocks?url=abc", "//example.org", "/blocks/%2e%2e"])("refuses %s", async (path) => {
    await expect(api.request("GET", path)).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
  it("only sends credentials in the Authorization header and prevents redirects", async () => {
    result({ items: [] });
    await api.search("a&b #t");
    expect(String(send.mock.calls[0][0])).toBe(url + "/documents/search?include=a%26b+%23t");
    expect(send.mock.calls[0][1]).toMatchObject({
      redirect: "error",
      headers: { Authorization: "Bearer example" },
      signal: expect.any(AbortSignal),
    });
  });
  it("supports unkeyed links", async () => {
    space();
    await new Craft({ url }).space();
    expect(send.mock.calls[0][1]?.headers).not.toHaveProperty("Authorization");
  });
  it.each([401, 403, 404, 429, 500])("hides private error responses %i", async (status) => {
    send.mockResolvedValueOnce(new Response("secret", { status }));
    await expect(api.tasks("active")).rejects.toMatchObject({ status, message: expect.not.stringContaining("secret") });
  });
  it("never retries uncertain writes or leaks transport errors", async () => {
    send.mockRejectedValueOnce(new Error(url));
    await expect(api.addTask("Task")).rejects.toThrow("Save unconfirmed");
    expect(send).toHaveBeenCalledTimes(1);
  });
});
describe("dates and capture", () => {
  const p = { addTimestamp: true, timeFormat: "hh:mm A", contentPrefix: ": ", contentSuffix: "!" } as Preferences;
  it("stays on local dates through midnight", () => {
    const now = new Date(2026, 11, 31, 23, 59);
    expect(day(now)).toBe("2026-12-31");
    expect(day(offset(1, now))).toBe("2027-01-01");
    expect(dailyText("Read", true, p, now)).toBe("- [ ] **11:59 PM**: Read!");
  });
  it("reads natural dates", () => expect(day(resolveDate("tomorrow", new Date(2026, 2, 7, 23))!)).toBe("2026-03-08"));
  it.each(["2026-02-29", "2026-13-01", "2026-04-31"])("blocks %s", (v) => {
    expect(() => validDay(v)).toThrow();
    expect(resolveDate(v)).toBeNull();
  });
  it("omits a dangling default prefix", () =>
    expect(dailyText("Hello", false, { ...p, addTimestamp: false })).toBe("Hello!"));
  it("posts one Markdown entry to the right day", async () => {
    result({ items: [{ id: "x" }, { id: "y" }] });
    await api.append({ date: "2026-12-31" }, "hello\\nworld", "start");
    expect(body().position).toEqual({ date: "2026-12-31", position: "start" });
  });
  it("rejects blank writes", async () => {
    await expect(api.append({ pageId: "doc" }, "  ")).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });
  it.each([{}, { items: [] }, { items: [{ id: "" }] }])("checks confirmation %j", async (value) => {
    result(value);
    await expect(api.append({ pageId: "doc" }, "test")).rejects.toThrow();
  });
});
describe("documents", () => {
  it("reads ordered Markdown", async () => {
    send.mockResolvedValueOnce(new Response("body"));
    expect(await api.read({ pageId: "a&b" })).toBe("body");
    expect(String(send.mock.calls[0][0])).toContain("id=a%26b");
    expect(send.mock.calls[0][1]?.headers).toMatchObject({ Accept: "text/markdown" });
  });
  it("does not render external images", () => expect(preview("![test](https://example.org)")).toMatch(/^\\/));
  it("supports folder creation destinations", async () => {
    result({ items: [{ id: "a" }] });
    result({ items: [{ id: "b" }] });
    await api.create("Notes", "Hi", "f");
    expect(body().destination).toEqual({ folderId: "f" });
    expect(body(1).position.pageId).toBe("a");
  });
  it("does not duplicate partly created documents", async () => {
    result({ items: [{ id: "a" }] });
    result({ items: [] });
    await expect(api.create("Notes", "Hi")).rejects.toBeInstanceOf(PartialDocument);
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("encodes deeplinks", () => expect(link("a&b", "id#2")).toBe("craftdocs://open?spaceId=a%26b&blockId=id%232"));
  it("sorts recent edits", async () => {
    result({
      items: [
        { id: "a", lastModifiedAt: "2025" },
        { id: "b", lastModifiedAt: "2026" },
      ],
    });
    expect((await api.recent())[0].id).toBe("b");
  });
});
describe("tasks and Space routing", () => {
  it("posts scheduled tasks using nested taskInfo", async () => {
    result({ items: [{ id: "task" }] });
    await api.addTask("Read", "2026-12-31", "2027-01-01");
    expect(body().tasks[0]).toEqual({
      markdown: "Read",
      location: { type: "inbox" },
      taskInfo: { state: "todo", scheduleDate: "2026-12-31", deadlineDate: "2027-01-01" },
    });
  });
  it("uses explicit Daily Note destinations", async () => {
    result({ items: [{ id: "task" }] });
    await api.addTask("Read", undefined, undefined, "2026-12-01");
    expect(body().tasks[0].location.type).toBe("dailyNote");
  });
  it("updates only selected fields", async () => {
    result({ items: [{ id: "task" }] });
    await api.updateTask("task", { state: "done" });
    expect(body().tasksToUpdate).toEqual([{ id: "task", taskInfo: { state: "done" } }]);
  });
  it("rejects mismatched update confirmations", async () => {
    result({ items: [{ id: "other" }] });
    await expect(api.updateTask("task", { scheduleDate: null })).rejects.toThrow();
  });
  it("tests the no-view command", async () => {
    space();
    result({ items: [{ id: "task" }] });
    await quick({ arguments: { title: "Pick up fruit" } });
    expect(hud).toHaveBeenCalledWith("Added to Space A Inbox");
  });
  it("does not send blank tasks", async () => {
    await quick({ arguments: { title: " " } });
    expect(fail).toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("keeps pins separate", async () => {
    await pin("a", { id: "d", title: "Name" }, true);
    expect(await pins("b")).toEqual([]);
    await pin("a", { id: "d", title: "Name" }, false);
    expect(await pins("a")).toEqual([]);
  });
  it("rejects a disabled active Space", async () => {
    space();
    await expect(changeSpace("A", { enabled: false })).rejects.toThrow();
  });
  it("never silently switches if an active Space disappears", async () => {
    preferences.apiUrl2 = url.replace("test", "other");
    space();
    space("B");
    await changeSpace("B", { activate: true });
    delete preferences.apiUrl2;
    space();
    await expect(connect()).rejects.toThrow();
  });
  it("deduplicates connections", async () => {
    preferences.apiUrl2 = url;
    space();
    space();
    expect((await connections()).sessions).toHaveLength(1);
  });
  it("never exposes API material in Space listings", async () => {
    space();
    expect(JSON.stringify(await listSpaces())).not.toContain(url);
  });
  it("requires explicit delete confirmation", async () => {
    space();
    expect(await confirmation({ method: "DELETE", path: "/blocks" })).toMatchObject({ style: "destructive" });
  });
  it("blocks unsupported AI paths", async () => {
    await expect(resource({ method: "GET", path: "/unsupported" })).rejects.toThrow();
  });
});
