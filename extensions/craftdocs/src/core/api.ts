import { day, offset, required, validDay } from "./dates";

export type Credentials = { url: string; key?: string };
export type Space = { id: string; name: string; timezone?: string };
export type Doc = { id: string; title: string; lastModifiedAt?: string; dailyNoteDate?: string };
export type Match = { documentId: string; blockIds?: string[]; markdown: string; lastModifiedAt?: string };
export type Folder = { id: string; name: string; folders?: Folder[]; documentCount?: number };
export type Scope = "active" | "upcoming" | "inbox" | "logbook" | "all";
export type Task = {
  id: string;
  markdown: string;
  taskInfo: { state: "todo" | "done" | "canceled"; scheduleDate?: string; deadlineDate?: string };
  location: { type: string; documentId?: string; date?: string; title?: string };
};
export type Target = { date: string } | { pageId: string };
export type Method = "GET" | "POST" | "PUT" | "DELETE";
export type Query = Record<string, string>;
type Item = { id: string };
type Envelope<T> = { items: T[] };

export class CraftError extends Error {
  constructor(
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}
export class PartialDocument extends CraftError {
  constructor(public doc: Doc) {
    super("Document created. Check its contents before adding more text.");
  }
}
export function endpoint(raw: string) {
  const bad = new CraftError("Use the HTTPS API URL from Craft → Imagine. MCP links are separate.");
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw bad;
  }
  if (u.protocol !== "https:" || u.host !== "connect.craft.do" || u.username || u.password || u.search || u.hash)
    throw bad;
  const m = u.pathname.match(/^\/(links?)\/([A-Za-z0-9._~-]+)(?:\/api\/v1(?:\/blocks)?)?\/?$/);
  if (!m) throw bad;
  return u.origin + "/" + m[1] + "/" + m[2] + "/api/v1";
}

function message(code: number) {
  switch (code) {
    case 401:
    case 403:
      return "Check the connection key and its access to this feature in Craft.";
    case 404:
      return "Unavailable in this connection. Check the target and the connection scope.";
    case 429:
      return "Craft is busy. Wait a moment before trying again.";
    default:
      return "Craft returned HTTP " + code + ". Check your connection and input.";
  }
}

function items<T>(data: Envelope<T>) {
  if (!Array.isArray(data?.items)) throw new CraftError("Unexpected Craft response.");
  return data.items;
}
function confirmed<T extends Item>(data: Envelope<T>, expected?: string) {
  const list = items(data);
  if (
    !list.length ||
    list.some((x) => typeof x?.id !== "string" || !x.id.trim()) ||
    (expected && list[0].id !== expected)
  )
    throw new CraftError("Save unconfirmed. Check Craft before trying again.");
  return list;
}

export class Craft {
  constructor(private readonly credentials: Credentials) {}
  async request<T>(method: Method, path: string, query: Query = {}, body?: unknown, markdown = false): Promise<T> {
    // The AI tool and commands share the same fixed origin and path checks.
    if (!/^\/[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/.test(path)) throw new CraftError("Invalid Craft API path.");
    const url = new URL(endpoint(this.credentials.url) + path);
    url.search = new URLSearchParams(query).toString();
    const key = this.credentials.key?.trim();
    const headers: Query = { Accept: markdown ? "text/markdown" : "application/json" };
    if (key) headers.Authorization = "Bearer " + key;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(18000),
        redirect: "error",
      });
      if (!response.ok) throw new CraftError(message(response.status), response.status);
      if (markdown) return (await response.text()) as T;
      if (response.status === 204) return null as T;
      return (await response.json()) as T;
    } catch (e) {
      if (e instanceof CraftError) throw e;
      throw new CraftError(
        method === "GET"
          ? "Could not read Craft. Check your connection."
          : "Save unconfirmed. Check Craft before trying again.",
      );
    }
  }
  async space() {
    const { space } = await this.request<{ space: Space }>("GET", "/connection");
    if (!space?.id || !space.name) throw new CraftError("Craft did not identify this Space.");
    return space;
  }
  async documents(filter: Query = {}) {
    const data = items(await this.request<Envelope<Doc>>("GET", "/documents", { ...filter, fetchMetadata: "true" }));
    return data.sort((a, b) => (b.lastModifiedAt ?? "").localeCompare(a.lastModifiedAt ?? ""));
  }
  recent() {
    return this.documents({ lastModifiedDateGte: day(offset(-14)) });
  }
  async search(query: string) {
    return items(
      await this.request<Envelope<Match>>("GET", "/documents/search", { include: required(query, "Search") }),
    );
  }
  async folders() {
    return items(await this.request<Envelope<Folder>>("GET", "/folders"));
  }
  async read(target: Target) {
    const query: Query =
      "date" in target ? { date: validDay(target.date) } : { id: required(target.pageId, "Document ID") };
    return this.request<string>("GET", "/blocks", { ...query, maxDepth: "-1" }, undefined, true);
  }
  async append(target: Target, content: string, position: "start" | "end" = "end") {
    const where =
      "date" in target ? { date: validDay(target.date) } : { pageId: required(target.pageId, "Document ID") };
    required(content);
    return confirmed(
      await this.request<Envelope<Item>>(
        "POST",
        "/blocks",
        {},
        { markdown: content, position: { ...where, position } },
      ),
    );
  }
  async create(title: string, content?: string, folderId?: string) {
    const destination = folderId ? { folderId } : { destination: "unsorted" };
    const [doc] = confirmed(
      await this.request<Envelope<Doc>>(
        "POST",
        "/documents",
        {},
        { documents: [{ title: required(title, "Title") }], destination },
      ),
    );
    if (content?.trim()) {
      try {
        await this.append({ pageId: doc.id }, content);
      } catch {
        throw new PartialDocument(doc);
      }
    }
    return doc;
  }
  async tasks(scope: Scope) {
    return items(await this.request<Envelope<Task>>("GET", "/tasks", { scope }));
  }
  async addTask(title: string, schedule?: string, deadline?: string, date?: string) {
    const taskInfo = {
      state: "todo",
      scheduleDate: schedule ? validDay(schedule) : undefined,
      deadlineDate: deadline ? validDay(deadline) : undefined,
    };
    const location = date ? { type: "dailyNote", date: validDay(date) } : { type: "inbox" };
    const tasks = [{ markdown: required(title, "Task title"), location, taskInfo }];
    return confirmed(await this.request<Envelope<Task>>("POST", "/tasks", {}, { tasks }))[0];
  }
  async updateTask(
    id: string,
    changes: { state?: "todo" | "done"; scheduleDate?: string | null; deadlineDate?: string | null },
  ) {
    if (changes.scheduleDate != null) validDay(changes.scheduleDate);
    if (changes.deadlineDate != null) validDay(changes.deadlineDate);
    const tasksToUpdate = [{ id: required(id, "Task ID"), taskInfo: changes }];
    return confirmed(await this.request<Envelope<Task>>("PUT", "/tasks", {}, { tasksToUpdate }), id)[0];
  }
}
export function link(spaceId: string, id: string) {
  return "craftdocs://open?" + new URLSearchParams({ spaceId, blockId: id });
}
