// Port of ~/.config/herdr/herdr-sessionizer.sh: open spaces first, then the
// project folders without one. Enter goes to the space, or makes it.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, spaces, run, home, theme, props, closeOverlay } from "herdr";

const PROJECT_DIRS = ["work", "personal", "workspace"].map((d) => `${home()}/${d}`);
const VISIBLE = 14;

function projectTitle(path) {
  const root = PROJECT_DIRS.find((d) => path?.startsWith(`${d}/`));
  return root && `${root.split("/").pop()}/${path.slice(root.length + 1)}`;
}

// Lower is better, null is no match: substrings first, then letters in order.
function score(title, query) {
  const text = title.toLowerCase();
  const at = text.indexOf(query);
  if (at >= 0) return at;
  let from = 0;
  for (const c of query) {
    from = text.indexOf(c, from) + 1;
    if (!from) return null;
  }
  return 1000 + from;
}

export default class Sessionizer extends View {
  init(_props, cx) {
    this.folders = [];
    this.at = 0;
    this.input = InputState.new({ placeholder: "Go to a space or project…" });
    this.input.on("change", (_e, cx) => { this.at = 0; cx.notify(); });
    this.input.on("submit", () => this.go(this.rows()[this.at]));
    this.input.focus();
    this.handle = cx.focus_handle();
    cx.spawn(async (cx) => {
      // Exits nonzero when one of the folders doesn't exist; the rest still print.
      const r = await exec("find", [...PROJECT_DIRS, "-mindepth", "1", "-maxdepth", "1", "-type", "d", "-not", "-name", ".*"]);
      const order = (p) => PROJECT_DIRS.findIndex((d) => p.startsWith(`${d}/`));
      this.folders = r.stdout.split("\n").filter(Boolean).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
      cx.notify();
    });
  }

  rows() {
    const seen = new Set();
    const rows = [];
    const add = (row) => {
      if (seen.has(row.title)) return;
      seen.add(row.title);
      rows.push(row);
    };
    for (const s of spaces()) add({ title: (!s.machine && projectTitle(s.folder)) || s.name, space: s.id });
    for (const folder of this.folders) add({ title: projectTitle(folder), folder });

    const query = this.input.value().toLowerCase().replace(/\s+/g, "");
    if (!query) return rows;
    return rows
      .map((row) => ({ row, score: score(row.title, query) }))
      .filter((r) => r.score !== null)
      .sort((a, b) => a.score - b.score)
      .map((r) => r.row);
  }

  go(row) {
    if (!row) return;
    closeOverlay(props().overlay);
    if (row.space) run("space.select", { id: row.space });
    else run("space.new", { name: row.title, folder: row.folder, machine: "" });
  }

  render() {
    const t = theme();
    const rows = this.rows();
    const first = Math.max(0, Math.min(this.at - VISIBLE + 1, rows.length - VISIBLE));
    return v_flex()
      .id("sessionizer")
      .track_focus(this.handle)
      .w_full()
      .p(14)
      .gap(8)
      .bg(t.popover)
      .text_size(13)
      .on_key_down((e, cx) => {
        const ctrl = e.modifiers.control;
        if (e.key === "escape") return closeOverlay(props().overlay);
        if (!rows.length) return;
        if (e.key === "down" || (ctrl && (e.key === "n" || e.key === "j"))) this.at = (this.at + 1) % rows.length;
        else if (e.key === "up" || (ctrl && (e.key === "p" || e.key === "k"))) this.at = (this.at + rows.length - 1) % rows.length;
        else return;
        cx.stop_propagation();
        cx.notify();
      })
      .child(
        h_flex().h(36).flex_none().px(10).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
          .child(Input.new(this.input).flex_1().h_full().text_color(t.foreground)))
      .children(rows.slice(first, first + VISIBLE).map((row, i) =>
        h_flex()
          .id(`row-${row.space ?? row.folder}`)
          .h(30)
          .flex_none()
          .px(10)
          .gap(10)
          .items_center()
          .rounded(6)
          .cursor_pointer()
          .when(first + i === this.at, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => this.go(row))
          .child(div().w(12).flex_none().text_color(row.space ? t.accent : t.dim).child(row.space ? "●" : "+"))
          .child(div().flex_1().truncate().text_color(row.space ? t.foreground : t.muted).child(row.title))
          .when(!!row.space, (el) => el.child(div().text_size(11).text_color(t.dim).child("open")))))
      .when(!rows.length, (el) => el.child(div().px(10).text_color(t.dim).child("No match")));
  }
}
