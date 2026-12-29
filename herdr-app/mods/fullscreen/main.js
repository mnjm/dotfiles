// Herdr has no fullscreen command to bind, so this mod toggles it, then closes.

import { View, div } from "gpui-kit";
import { checking, closeOverlay, props } from "herdr";

export default class Fullscreen extends View {
  init() {
    if (checking()) return;
    window.toggle_fullscreen();
    closeOverlay(props().overlay);
  }

  render() {
    return div();
  }
}
