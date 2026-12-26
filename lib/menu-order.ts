export type MenuPlace = "before" | "after" | "child";
export type MenuDrop = { id: string; place: MenuPlace };

export function menuDropPlace(input: {
  targetId: string;
  targetParentId: string;
  dragHasChildren: boolean;
  pointerX: number;
  pointerY: number;
  labelLeft: number;
  labelTop: number;
  labelHeight: number;
}): MenuDrop {
  const { targetId, targetParentId, dragHasChildren, pointerX, pointerY, labelLeft, labelTop, labelHeight } = input;
  const canNest = !targetParentId && !dragHasChildren;
  const pulledOut = Boolean(targetParentId) && pointerX < labelLeft - 12;
  if (pulledOut) {
    return { id: targetParentId, place: pointerY < labelTop + labelHeight / 2 ? "before" : "after" };
  }
  if (canNest && pointerX >= labelLeft + 64) return { id: targetId, place: "child" };
  return { id: targetId, place: pointerY < labelTop + labelHeight / 2 ? "before" : "after" };
}

export function moveMenuItem<T extends { id: string; parentId: string }>(items: T[], dragId: string, drop: MenuDrop): T[] {
  const dragged = items.find((item) => item.id === dragId);
  const target = items.find((item) => item.id === drop.id);
  if (!dragged || !target || dragId === target.id || target.parentId === dragId) return items;
  const hasKids = items.some((item) => item.parentId === dragId);
  const rest = items.filter((item) => item.id !== dragId);
  const nest = drop.place === "child" && !target.parentId && !hasKids;
  if (hasKids) {
    const topId = target.parentId || target.id;
    let index = rest.findIndex((item) => item.id === topId);
    if (drop.place !== "before") {
      const last = rest.reduce((at, item, itemIndex) => item.id === topId || item.parentId === topId ? itemIndex : at, index);
      index = last + 1;
    }
    rest.splice(Math.max(index, 0), 0, { ...dragged, parentId: "" });
    return rest;
  }
  const next = { ...dragged, parentId: nest ? target.id : target.parentId };
  let index = rest.findIndex((item) => item.id === target.id);
  if (nest || (drop.place === "after" && !target.parentId)) {
    const last = rest.reduce((at, item, itemIndex) => item.id === target.id || item.parentId === target.id ? itemIndex : at, index);
    index = last + 1;
  } else if (drop.place === "after") index += 1;
  rest.splice(Math.max(index, 0), 0, next);
  return rest;
}
