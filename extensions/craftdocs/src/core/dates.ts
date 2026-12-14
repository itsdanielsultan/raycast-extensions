import { parseDate } from "chrono-node";

export function day(date = new Date()) {
  const two = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

export function offset(n: number, now = new Date()) {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n, 12);
}

export function validDay(input: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input) || day(new Date(input + "T12:00:00")) !== input)
    throw new Error("Enter a valid date in YYYY-MM-DD format.");
  return input;
}

export function resolveDate(text: string, now = new Date()) {
  const value = text.trim();
  if (!value) return now;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    try {
      return new Date(validDay(value) + "T12:00:00");
    } catch {
      return null;
    }
  }
  return parseDate(value, now);
}

export function required(value: string, label = "Content") {
  if (!value?.trim()) throw new Error(label + " is required.");
  return value.trim();
}

export function dailyText(text: string, task: boolean, p: Preferences, now = new Date()) {
  const hour = now.getHours(),
    h = hour % 12 || 12;
  const pad = (n: number) => String(n).padStart(2, "0");
  const tokens: Record<string, string> = {
    H: String(hour),
    HH: pad(hour),
    h: String(h),
    hh: pad(h),
    mm: pad(now.getMinutes()),
    m: String(now.getMinutes()),
    ss: pad(now.getSeconds()),
    s: String(now.getSeconds()),
    A: hour < 12 ? "AM" : "PM",
    a: hour < 12 ? "am" : "pm",
  };
  const stamp = p.addTimestamp
    ? "**" + (p.timeFormat || "HH:mm").replace(/HH|hh|mm|ss|[HhmsAa]/g, (t) => tokens[t]) + "**"
    : "";
  const prefix = p.addTimestamp || p.contentPrefix !== ": " ? p.contentPrefix : "";
  return (task ? "- [ ] " : "") + stamp + prefix + required(text) + p.contentSuffix;
}

export function excerpt(text: string) {
  return text
    .replace(/^[\s#>*-]*(?:\[[ xX-]\]\s*)?/, "")
    .replace(/\*\*/g, "")
    .split("\n")[0]
    .trim()
    .slice(0, 140);
}

// Do not load externally hosted images when rendering another person's Markdown.
export function preview(markdown: string) {
  return markdown.replace(/!\[/g, "\\![").replace(/<img\b[^>]*>/gi, "[Image]");
}
