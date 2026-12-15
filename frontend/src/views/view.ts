/**
 * Base for the panel's views (one per screen family, composed by the panel element in src/panel.ts).
 *
 * A view gets the shared store as `this.s` (config, navigation, editor, toasts, websocket, shared helpers) and
 * the other views as `this.v` for the few explicit cross-view calls (e.g. the room page shows plan timelines
 * from `this.v.plans`). It keeps its own screen state in fields made reactive with `reactive()` from the store
 * module, so setting one re-renders the panel. Lifecycle hooks it may implement are listed in ViewHooks.
 */
import type { Coll, PanelStore, ViewHooks, Views } from "../store";

export abstract class View implements ViewHooks {
  constructor(readonly s: PanelStore, readonly v: Views) {}

  editorOpened?(coll: Coll, item: any): void;
  editorClosed?(): void;
  liveHass?(): boolean;
  willUpdate?(): void;
  updated?(): void;
  disconnected?(): void;

  /** Re-render the panel (used by reactive fields). */
  requestUpdate() { this.s.requestUpdate(); }

  get hass() { return this.s.hass; }
}
