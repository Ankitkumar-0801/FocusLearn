// Pure functions for the workspace layout tree. No React in this file.
// A "group" holds tabbed panels. A "split" arranges children in a row or column.

export const HEADER = 38; // tab strip height, also the size of a minimized group
export const GAP = 6; // resize divider thickness
const MIN_WIDTH = 220;
const MIN_HEIGHT = 120;

let counter = 0;
const newId = () => `n${Date.now().toString(36)}${(counter++).toString(36)}`;

export const group = (tabs, active = tabs[0]) => ({
  type: "group", id: newId(), tabs, active, minimized: false,
});

export const split = (dir, children, sizes) => ({
  type: "split", id: newId(), dir, children, sizes,
});

export const PRESETS = {
  focus: { label: "Focus Mode", build: () => group(["learning"]) },
  split: {
    label: "Split Mode",
    build: () => split("row", [group(["learning"]), group(["notes"])], [50, 50]),
  },
  study: {
    label: "Study Mode",
    build: () =>
      split("col", [
        split("row", [group(["learning"]), group(["notes", "assistant", "ai-notes"])], [58, 42]),
        group(["pdf", "quiz", "flashcards"]),
      ], [70, 30]),
  },
  research: {
    label: "Research Mode",
    build: () =>
      split("row", [
        group(["pdf"]),
        split("col", [group(["notes"]), group(["assistant"])], [55, 45]),
      ], [55, 45]),
  },
};

export function listGroups(node) {
  if (!node) return [];
  return node.type === "group" ? [node] : node.children.flatMap(listGroups);
}

export const findGroupOf = (tree, tab) =>
  listGroups(tree).find((g) => g.tabs.includes(tab));

function mapNode(node, id, change) {
  if (!node) return node;
  if (node.id === id) return change(node);
  if (node.type === "group") return node;
  return { ...node, children: node.children.map((c) => mapNode(c, id, change)) };
}

export const updateNode = (tree, id, patch) =>
  mapNode(tree, id, (node) => ({ ...node, ...patch }));

// Remove empty groups, unwrap one-child splits and merge same-direction splits.
function normalize(node) {
  if (!node) return null;
  if (node.type === "group") return node.tabs.length ? node : null;

  const children = [];
  const sizes = [];
  node.children.forEach((child, i) => {
    const next = normalize(child);
    if (!next) return;
    if (next.type === "split" && next.dir === node.dir) {
      const total = next.sizes.reduce((a, b) => a + b, 0);
      next.children.forEach((grandchild, j) => {
        children.push(grandchild);
        sizes.push((node.sizes[i] * next.sizes[j]) / total);
      });
    } else {
      children.push(next);
      sizes.push(node.sizes[i]);
    }
  });

  if (!children.length) return null;
  if (children.length === 1) return children[0];
  return { ...node, children, sizes };
}

function strip(node, tabs) {
  if (!node) return null;
  if (node.type === "split") {
    return { ...node, children: node.children.map((c) => strip(c, tabs)) };
  }
  const left = node.tabs.filter((t) => !tabs.includes(t));
  return { ...node, tabs: left, active: left.includes(node.active) ? node.active : left[0] };
}

export const removeTabs = (tree, tabs) => normalize(strip(tree, tabs));

// Move tabs onto a target group. side: "center" | "left" | "right" | "top" | "bottom"
export function moveTabs(tree, tabs, targetId, side) {
  const target = listGroups(tree).find((g) => g.id === targetId);
  if (!target) return tree;
  const staying = target.tabs.filter((t) => !tabs.includes(t));
  const alreadyThere = tabs.every((t) => target.tabs.includes(t));
  if (alreadyThere && (side === "center" || !staying.length)) return tree;

  // Detach first, but keep the target group even if it is temporarily empty.
  const detached = strip(tree, tabs);
  const placed = mapNode(detached, targetId, (node) => {
    if (side === "center") {
      return { ...node, tabs: [...node.tabs, ...tabs], active: tabs[0], minimized: false };
    }
    const added = group(tabs);
    const dir = side === "left" || side === "right" ? "row" : "col";
    const before = side === "left" || side === "top";
    return split(dir, before ? [added, node] : [node, added], [50, 50]);
  });
  return normalize(placed);
}

// Bring back a hidden panel.
export function addTab(tree, tab) {
  if (!tree) return group([tab]);
  const home = listGroups(PRESETS.study.build()).find((g) => g.tabs.includes(tab));
  const groups = listGroups(tree);
  const target =
    groups.find((g) => g.tabs.some((t) => home?.tabs.includes(t))) || groups[groups.length - 1];
  return updateNode(tree, target.id, {
    tabs: [...target.tabs, tab], active: tab, minimized: false,
  });
}

const isCollapsed = (node) =>
  node.type === "group" ? node.minimized : node.children.every(isCollapsed);

// Turn the tree into pixel rectangles. Panels are positioned from these, so
// moving them never remounts their content (a playing video keeps playing).
export function computeLayout(tree, width, height) {
  const groups = [];
  const dividers = [];

  function walk(node, x, y, w, h) {
    if (node.type === "group") {
      groups.push({ node, x, y, w, h });
      return;
    }
    // Stack side-by-side panels when there is not enough room (tablets).
    const dir = node.dir === "row" && w / node.children.length < 300 ? "col" : node.dir;
    const row = dir === "row";
    const collapsed = node.children.map(isCollapsed);
    const room = (row ? w : h) - GAP * (node.children.length - 1);
    const fixed = collapsed.filter(Boolean).length * HEADER;
    const weight = node.sizes.reduce((sum, s, i) => (collapsed[i] ? sum : sum + s), 0);

    let offset = row ? x : y;
    const lengths = node.children.map((_, i) =>
      collapsed[i] ? HEADER : Math.max(0, ((room - fixed) * node.sizes[i]) / weight),
    );

    node.children.forEach((child, i) => {
      const length = lengths[i];
      if (row) walk(child, offset, y, length, h);
      else walk(child, x, offset, w, length);
      offset += length;
      if (i < node.children.length - 1) {
        dividers.push({
          key: `${node.id}-${i}`, splitId: node.id, index: i, dir,
          sizes: node.sizes, a: length, b: lengths[i + 1],
          min: row ? MIN_WIDTH : MIN_HEIGHT,
          disabled: collapsed[i] || collapsed[i + 1],
          x: row ? offset : x, y: row ? y : offset,
          w: row ? GAP : w, h: row ? h : GAP,
        });
        offset += GAP;
      }
    });
  }

  if (tree) walk(tree, 0, 0, width, height);
  return { groups, dividers };
}

export function resizedSizes(divider, delta) {
  const { sizes, index, a, b } = divider;
  const pixels = a + b;
  const min = Math.min(divider.min, pixels / 2);
  const nextA = Math.max(min, Math.min(pixels - min, a + delta));
  const total = sizes[index] + sizes[index + 1];
  const next = [...sizes];
  next[index] = (total * nextA) / pixels;
  next[index + 1] = total - next[index];
  return next;
}

// Reject damaged or outdated saved layouts.
export function isValidTree(node, known, seen = new Set()) {
  if (node === null) return true;
  if (node?.type === "group") {
    return Array.isArray(node.tabs) && node.tabs.length > 0 && node.tabs.includes(node.active) &&
      node.tabs.every((t) => known.includes(t) && !seen.has(t) && seen.add(t));
  }
  return node?.type === "split" && Array.isArray(node.children) && node.children.length > 1 &&
    Array.isArray(node.sizes) && node.sizes.length === node.children.length &&
    node.sizes.every((s) => Number.isFinite(s) && s > 0) &&
    node.children.every((c) => c && isValidTree(c, known, seen));
}
