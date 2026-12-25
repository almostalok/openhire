export async function ask(body: Record<string, unknown>) {
  const response = await fetch("/api/coach", {
    method: "POST",
    headers: { "content-type": "application/json", "x-open-hire": "web" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw Error(payload.message || "Could not get a response.");
  return payload as {
    source: string;
    answer: string;
    selected?: string[];
    fallback?: boolean;
  };
}
