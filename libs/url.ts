const SHARE_PROTOCOL = "https://";

export function toShareHost(value: string): string {
  const trimmed = value.trim();

  if (
    !trimmed ||
    (/^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) &&
      !/^https?:\/\//i.test(trimmed))
  ) {
    return "";
  }

  try {
    const candidate = `${SHARE_PROTOCOL}${trimmed.replace(/^https?:\/\//i, "")}`;
    const parsed = new URL(candidate);

    if (!parsed.hostname || parsed.username || parsed.password) return "";

    return parsed.host.replace(/^www\./i, "");
  } catch {
    return "";
  }
}

export function resolveSharedOrigin(value: string): string | null {
  const host = toShareHost(value);
  return host ? `${SHARE_PROTOCOL}${host}` : null;
}
