// A key can only open a mod without props, and the shipped worktree dialog
// needs to know the space. This opens it for the current one, then closes.

import { View, div } from "gpui-kit";
import { checking, closeOverlay, focused, openOverlay, props } from "herdr";

export default class WorktreeHere extends View {
  init(_props, cx) {
    if (checking()) return;
    const at = focused();
    openOverlay({ mod: "worktree", kind: "dialog", width: 460, height: 280, props: { space: at?.space, folder: at?.cwd, action: "new" } });
    closeOverlay(props().overlay);
  }

  render() {
    return div();
  }
}
