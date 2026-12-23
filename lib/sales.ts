export function meetingLinkVisible(enabled: ReadonlySet<string>) {
  return enabled.has("sales");
}
