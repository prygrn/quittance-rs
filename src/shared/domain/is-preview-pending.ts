import type { DisplayedScreenState } from "./displayed-screen-state";

/** Vrai entre la demande d'un aperçu et sa réponse. */
export function isPreviewPending(state: DisplayedScreenState): boolean {
  return state.status === "previewing" && state.previewHtml === null;
}
