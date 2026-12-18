// Small fetch helpers shared by the platform clients: JSON in/out and readable errors.
export class ApiError extends Error {
  constructor(
    public service: string,
    public status: number,
    public body: string,
  ) {
    super(`${service} ${status}: ${summarize(body)}`);
  }
}

function summarize(body: string) {
  try {
    const j = JSON.parse(body);
    const e = j.error ?? j;
    return String(e.message ?? e.error_user_msg ?? e.description ?? e.error_description ?? e.code ?? body).slice(0, 300);
  } catch {
    return body.slice(0, 300);
  }
}

export async function call<T = any>(service: string, url: string, init: RequestInit & {json?: unknown; form?: Record<string, string>} = {}): Promise<T> {
  const headers = new Headers(init.headers);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json; charset=UTF-8');
    body = JSON.stringify(init.json);
  } else if (init.form) {
    headers.set('Content-Type', 'application/x-www-form-urlencoded');
    body = new URLSearchParams(init.form).toString();
  }
  const res = await fetch(url, {...init, headers, body});
  const text = await res.text();
  if (!res.ok) throw new ApiError(service, res.status, text);
  if (!text) return {} as T;
  try {
    return JSON.parse(text);
  } catch {
    return text as T;
  }
}

export const qs = (o: Record<string, string | number | boolean | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])).toString();

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
