import {
  type PreviewPaneElements,
  type PreviewPaneView,
  renderPreviewPane,
} from "./render-preview-pane";
import { type ElementLookup, requireElement } from "../../shared/dom/require-element";

export interface PreviewPaneOptions {
  readonly root: ParentNode;
}

export interface PreviewPane {
  readonly render: (view: PreviewPaneView) => void;
}

/** Branche la zone d'aperçu : la quittance, son statut et les messages qui la remplacent. */
export function mountPreviewPane(options: PreviewPaneOptions): PreviewPane {
  const elements = findPreviewPaneElements(options.root);
  return { render: (view) => renderPreviewPane({ elements, view }) };
}

function findPreviewPaneElements(root: ParentNode): PreviewPaneElements {
  const find = <T extends Element>(lookup: Omit<ElementLookup<T>, "root">): T =>
    requireElement({ root, ...lookup });
  return {
    previewStatus: find({ selector: "#preview-status", type: HTMLElement }),
    previewStatusLabel: find({
      selector: "#preview-status .preview-status-label",
      type: HTMLElement,
    }),
    previewPane: find({ selector: "#preview-pane", type: HTMLElement }),
    previewEmpty: find({ selector: "#preview-empty", type: HTMLElement }),
    previewEmptyTitle: find({ selector: "#preview-empty .pane-message-title", type: HTMLElement }),
    previewEmptyText: find({ selector: "#preview-empty .pane-message-text", type: HTMLElement }),
    previewLoading: find({ selector: "#preview-loading", type: HTMLElement }),
    previewFailure: find({ selector: "#preview-failure", type: HTMLElement }),
    previewFailureTitle: find({
      selector: "#preview-failure .pane-failure-title",
      type: HTMLElement,
    }),
    previewFailureText: find({
      selector: "#preview-failure .pane-failure-text",
      type: HTMLElement,
    }),
    previewFailureHint: find({
      selector: "#preview-failure .pane-failure-hint",
      type: HTMLElement,
    }),
    previewPage: find({ selector: "#preview-page", type: HTMLElement }),
    previewFrame: find({ selector: "#preview-frame", type: HTMLIFrameElement }),
  };
}
