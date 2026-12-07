import { useEffect, useState } from "react";
import {
  PRESETS, addTab, findGroupOf, isValidTree, listGroups, moveTabs, removeTabs, updateNode,
} from "./layoutModel.js";

const STORAGE_KEY = "focuslearn-workspace-v2";

function defaultState() {
  return { preset: "study", tree: PRESETS.study.build(), max: null, custom: null, saved: [], mobileTab: "learning" };
}

function loadState(panelIds) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (stored && isValidTree(stored.tree, panelIds)) {
      return {
        ...defaultState(),
        ...stored,
        custom: stored.custom && isValidTree(stored.custom, panelIds) ? stored.custom : null,
        saved: (stored.saved || []).filter((item) => isValidTree(item.tree, panelIds)),
      };
    }
  } catch {
    console.error("Could not load the saved workspace layout.");
  }
  return defaultState();
}

export default function useWorkspaceLayout(panelIds) {
  const [state, setState] = useState(() => loadState(panelIds));

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  // A change to the arrangement turns the current layout into "Custom Mode".
  const arrange = (change) =>
    setState((s) => {
      const tree = change(s.tree);
      return tree === s.tree ? s : { ...s, tree, custom: tree, preset: "custom", max: null };
    });

  // Switching tabs or minimizing does not change which layout you are using.
  const adjust = (change) =>
    setState((s) => {
      const tree = change(s.tree);
      return { ...s, tree, custom: s.preset === "custom" ? tree : s.custom };
    });

  const actions = {
    move: (tabs, targetId, side) => arrange((tree) => moveTabs(tree, tabs, targetId, side)),
    resize: (splitId, sizes) => arrange((tree) => updateNode(tree, splitId, { sizes })),
    hide: (tabs) => arrange((tree) => removeTabs(tree, tabs)),
    show: (tab) => arrange((tree) => (findGroupOf(tree, tab) ? tree : addTab(tree, tab))),
    activate: (groupId, tab) => adjust((tree) => updateNode(tree, groupId, { active: tab, minimized: false })),
    toggleMinimize: (groupId) => {
      adjust((tree) => {
        const target = listGroups(tree).find((g) => g.id === groupId);
        return updateNode(tree, groupId, { minimized: !target?.minimized });
      });
      setState((s) => ({ ...s, max: null }));
    },
    toggleMaximize: (groupId) => {
      adjust((tree) => updateNode(tree, groupId, { minimized: false }));
      setState((s) => ({ ...s, max: s.max === groupId ? null : groupId }));
    },
    // Used by the top navigation: show the panel wherever it is.
    open: (tab) =>
      setState((s) => {
        const existing = findGroupOf(s.tree, tab);
        const tree = existing
          ? updateNode(s.tree, existing.id, { active: tab, minimized: false })
          : addTab(s.tree, tab);
        const owner = findGroupOf(tree, tab);
        const preset = existing ? s.preset : "custom";
        return {
          ...s, tree, preset, mobileTab: tab,
          custom: preset === "custom" ? tree : s.custom,
          max: s.max ? owner.id : null,
        };
      }),
    applyPreset: (preset) =>
      setState((s) => {
        const tree = preset === "custom" ? s.custom || s.tree : PRESETS[preset].build();
        return { ...s, preset, tree, max: null, mobileTab: listGroups(tree)[0]?.active || s.mobileTab };
      }),
    saveLayout: (name) =>
      setState((s) => ({
        ...s,
        saved: [...s.saved.filter((item) => item.name !== name), { name, tree: s.tree }],
      })),
    restoreLayout: (name) =>
      setState((s) => {
        const item = s.saved.find((entry) => entry.name === name);
        return item ? { ...s, tree: item.tree, custom: item.tree, preset: "custom", max: null } : s;
      }),
    deleteLayout: (name) =>
      setState((s) => ({ ...s, saved: s.saved.filter((item) => item.name !== name) })),
    restoreDefault: () =>
      setState((s) => ({ ...defaultState(), saved: s.saved, custom: s.custom })),
    resetEverything: () => setState(defaultState()),
  };

  return [state, actions];
}
