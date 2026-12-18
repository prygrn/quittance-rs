import type { DisplayedScreenState } from "./displayed-screen-state";
import { isPreviewPending } from "./is-preview-pending";
import type { TemplateInfo } from "../gateway/api";

/** Un aperçu se demande dès qu'un modèle existe, hors envoi et hors aperçu déjà en cours. */
export function canRequestPreview(view: {
  readonly screenState: DisplayedScreenState;
  readonly templates: readonly TemplateInfo[];
}): boolean {
  const { screenState } = view;
  return (
    view.templates.length > 0 && screenState.status !== "sending" && !isPreviewPending(screenState)
  );
}
