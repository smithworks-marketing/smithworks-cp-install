export function robotsChecks(value: string) {
  return {
    noindex: value.includes("noindex"),
    nofollow: value.includes("nofollow"),
  };
}

export function robotsValue(noindex: boolean, nofollow: boolean) {
  return `${noindex ? "noindex" : "index"},${nofollow ? "nofollow" : "follow"}`;
}
