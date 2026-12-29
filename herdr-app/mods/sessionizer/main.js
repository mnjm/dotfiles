// Port of ~/.config/herdr/herdr-sessionizer.sh: pick a machine (skipped when
// there is only one), then its open spaces, followed by its project folders
// without one. Enter goes to the space, or makes it there.

import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { exec, machines, spaces, run, theme, props, closeOverlay } from "herdr";

// In the home folder of the picked machine.
const PROJECT_DIRS = ["work", "personal", "workspace"];
const VISIBLE = 14;

// "/home/me/work/api" is "work/api".
function projectTitle(path) {
  return path.split("/").slice(-2).join("/");
}

// The query's letters appear in the title, in order.
function matches(title, query) {
  const text = title.toLowerCase();
  let from = 0;
  for (const c of query) {
    from = text.indexOf(c, from) + 1;
    if (!from) return false;
  }
  return true;
}

export default class Sessionizer extends View {
  init(_props, cx) {
    this.machine = undefined; // Not picked yet; null is this computer.
    this.folders = [];
    this.input = InputState.new({ placeholder: "Type to filter…" });
    this.input.on("change", (_e, cx) => { this.at = 0; cx.notify(); });
    this.input.on("submit", (_e, cx) => this.go(this.rows()[this.at], cx));
    this.input.focus();
    this.handle = cx.focus_handle();

    const all = this.machineRows();
    const current = spaces().find((s) => s.active)?.machine ?? null;
    this.at = Math.max(0, all.findIndex((row) => row.machine === current));
    if (all.length === 1) this.pick(all[0].machine, cx);
  }

  machineRows() {
    return machines().filter((m) => m.layout !== "unavailable").map((m) => ({ title: m.name ?? "This computer", machine: m.name }));
  }

  pick(machine, cx) {
    this.machine = machine;
    this.at = 0;
    if (this.input.value()) this.input.set_value("");
    cx.notify();
    cx.spawn(async (cx) => {
      // Exits nonzero when one of the folders doesn't exist; the rest still print.
      const dirs = PROJECT_DIRS.map((d) => `"$HOME/${d}"`).join(" ");
      const r = await exec("sh", ["-c", `find ${dirs} -mindepth 1 -maxdepth 1 -type d -not -name '.*'`], { on: this.machine });
      const order = (p) => PROJECT_DIRS.indexOf(p.split("/").at(-2));
      this.folders = r.stdout.split("\n").filter(Boolean).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
      cx.notify();
    });
  }

  spaceRows() {
    const rows = spaces().filter((s) => s.machine === this.machine).map((s) => ({ title: s.name, space: s.id }));
    const open = new Set(rows.map((row) => row.title));
    for (const folder of this.folders) {
      const title = projectTitle(folder);
      if (!open.has(title)) rows.push({ title, folder });
    }
    return rows;
  }

  rows() {
    const rows = this.machine === undefined ? this.machineRows() : this.spaceRows();
    const query = this.input.value().toLowerCase().replace(/\s+/g, "");
    // Not sorted by match, like fzf --no-sort: open spaces stay first.
    return rows.filter((row) => matches(row.title, query));
  }

  go(row, cx) {
    if (!row) return;
    if (row.machine !== undefined) return this.pick(row.machine, cx);
    closeOverlay(props().overlay);
    if (row.space) run("space.select", { id: row.space });
    else run("space.new", { name: row.title, folder: row.folder, machine: this.machine ?? "" });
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
          .id(`row-${row.space ?? row.folder ?? row.title}`)
          .h(30)
          .flex_none()
          .px(10)
          .gap(10)
          .items_center()
          .rounded(6)
          .cursor_pointer()
          .when(first + i === this.at, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.go(row, cx))
          .child(div().w(12).flex_none().text_color(row.space ? t.accent : t.dim).child(row.space ? "●" : row.folder ? "+" : "›"))
          .child(div().flex_1().truncate().text_color(row.folder ? t.muted : t.foreground).child(row.title))
          .when(!!row.space, (el) => el.child(div().text_size(11).text_color(t.dim).child("open")))))
      .when(!rows.length, (el) => el.child(div().px(10).text_color(t.dim).child("No match")));
  }
}
