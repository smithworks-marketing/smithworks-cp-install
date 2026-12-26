export const HELP_REQUEST_TYPES = ["Feedback", "Feature Request", "Support"] as const;

export type HelpRequestType = (typeof HELP_REQUEST_TYPES)[number];

export function helpRequestType(value: string): HelpRequestType | "" {
  return HELP_REQUEST_TYPES.includes(value as HelpRequestType) ? value as HelpRequestType : "";
}
