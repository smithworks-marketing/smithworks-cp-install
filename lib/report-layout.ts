export type ReportDirection = "asc" | "desc";

export type ReportLayout = {
  order: string[];
  hidden: string[];
  sort: string;
  direction: ReportDirection;
};

export function reportLayout(value: unknown, columns: string[], fallbackSort: string, fallbackDirection: ReportDirection): ReportLayout {
  const raw = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const known = new Set(columns);
  const order = Array.isArray(raw.order) ? raw.order.filter((item): item is string => typeof item === "string" && known.has(item)) : [];
  for (const key of columns) if (!order.includes(key)) order.push(key);
  const hidden = new Set(Array.isArray(raw.hidden) ? raw.hidden.filter((item): item is string => typeof item === "string" && known.has(item)) : []);
  if (order.every((key) => hidden.has(key))) hidden.clear();
  const sort = typeof raw.sort === "string" && known.has(raw.sort) ? raw.sort : (known.has(fallbackSort) ? fallbackSort : columns[0] || "");
  const direction = raw.direction === "asc" || raw.direction === "desc" ? raw.direction : fallbackDirection;
  return { order, hidden: [...hidden], sort, direction };
}

export function moveReportColumn(order: string[], key: string, direction: -1 | 1) {
  const index = order.indexOf(key);
  const next = index + direction;
  if (index < 0 || next < 0 || next >= order.length) return order;
  const copy = [...order];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  return copy;
}
