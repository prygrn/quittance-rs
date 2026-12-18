import { COMMAND_ERROR_MESSAGES } from "../../shared/domain/command-error-messages";
import type { CommandErrorCode } from "../../shared/gateway/api";
import type { DisplayedScreenState } from "../../shared/domain/displayed-screen-state";
import { isPreviewPending } from "../../shared/domain/is-preview-pending";
import { setText } from "../../shared/dom/set-text";

type StatusTone = "neutral" | "busy" | "success" | "error";

interface PreviewStatus {
  readonly label: string;
  readonly tone: StatusTone;
}

// Textes de la zone repris de la maquette ; les messages d'erreur ont leur propre module.
const PREVIEW_TEXTS = {
  EMPTY_TITLE: "Aucun aperçu pour le moment",
  EMPTY_TEXT:
    "Remplissez le formulaire puis cliquez sur « Aperçu » pour vérifier la quittance avant de l'envoyer.",
  STALE_TITLE: "L'aperçu n'est plus à jour",
  STALE_TEXT:
    "Le formulaire ou le modèle a changé. Cliquez sur « Aperçu » pour régénérer la quittance avant de l'envoyer.",
} as const;

const PREVIEW_STATUSES = {
  NOT_GENERATED: { label: "Non généré", tone: "neutral" },
  STALE: { label: "À régénérer", tone: "neutral" },
  GENERATING: { label: "Génération…", tone: "busy" },
  UP_TO_DATE: { label: "À jour", tone: "success" },
  SENDING: { label: "Envoi…", tone: "busy" },
  SENT: { label: "Envoyée", tone: "success" },
  PREVIEW_FAILED: { label: "Échec de l’aperçu", tone: "error" },
  SEND_FAILED: { label: "À jour · envoi échoué", tone: "error" },
} as const satisfies Record<string, PreviewStatus>;

/** Éléments de `index.html` propres à la zone d'aperçu. */
export interface PreviewPaneElements {
  readonly previewStatus: HTMLElement;
  readonly previewStatusLabel: HTMLElement;
  readonly previewPane: HTMLElement;
  readonly previewEmpty: HTMLElement;
  readonly previewEmptyTitle: HTMLElement;
  readonly previewEmptyText: HTMLElement;
  readonly previewLoading: HTMLElement;
  readonly previewFailure: HTMLElement;
  readonly previewFailureTitle: HTMLElement;
  readonly previewFailureText: HTMLElement;
  readonly previewFailureHint: HTMLElement;
  readonly previewPage: HTMLElement;
  readonly previewFrame: HTMLIFrameElement;
}

/** Ce que la zone d'aperçu affiche, tenu par l'écran. */
export interface PreviewPaneView {
  readonly screenState: DisplayedScreenState;
  /** Vrai quand la saisie a changé après un aperçu. */
  readonly isPreviewStale: boolean;
  /** Échec du chargement des modèles, qui rend tout aperçu impossible. */
  readonly templateLoadError: CommandErrorCode | null;
}

/** Reporte l'état de l'écran sur la zone d'aperçu et son statut. */
export function renderPreviewPane(options: {
  readonly elements: PreviewPaneElements;
  readonly view: PreviewPaneView;
}): void {
  const { elements, view } = options;
  const { screenState } = view;
  const isWaitingForPreview = isPreviewPending(screenState);
  const previewHtml = displayedPreviewHtml(screenState);
  const paneFailureCode = paneFailureCodeOf(view);
  const failure = paneFailureCode === null ? null : COMMAND_ERROR_MESSAGES[paneFailureCode];

  const status = previewStatusOf(view);
  elements.previewStatus.dataset["tone"] = status.tone;
  setText({ element: elements.previewStatusLabel, text: status.label });

  elements.previewPane.setAttribute("aria-busy", String(isWaitingForPreview));
  elements.previewEmpty.hidden = !(screenState.status === "idle" && paneFailureCode === null);
  setText({
    element: elements.previewEmptyTitle,
    text: view.isPreviewStale ? PREVIEW_TEXTS.STALE_TITLE : PREVIEW_TEXTS.EMPTY_TITLE,
  });
  setText({
    element: elements.previewEmptyText,
    text: view.isPreviewStale ? PREVIEW_TEXTS.STALE_TEXT : PREVIEW_TEXTS.EMPTY_TEXT,
  });
  elements.previewLoading.hidden = !isWaitingForPreview;
  elements.previewFailure.hidden = failure === null;
  setText({ element: elements.previewFailureTitle, text: failure?.title ?? "" });
  setText({ element: elements.previewFailureText, text: failure?.text ?? "" });
  // Sans modèle chargé, relancer l'aperçu ne sert à rien : le conseil est masqué.
  elements.previewFailureHint.hidden = view.templateLoadError !== null;
  elements.previewPage.hidden = previewHtml === null;
  elements.previewPage.dataset["dimmed"] = String(screenState.status === "sending");
  // Réécrire `srcdoc` recharge l'iframe : seul un nouvel aperçu le remplace.
  if (previewHtml !== null && elements.previewFrame.getAttribute("srcdoc") !== previewHtml) {
    elements.previewFrame.setAttribute("srcdoc", previewHtml);
  }
}

function displayedPreviewHtml(state: DisplayedScreenState): string | null {
  switch (state.status) {
    case "previewing":
    case "sending":
    case "sent":
      return state.previewHtml;
    case "error":
      return state.sendRetry?.previewHtml ?? null;
    case "idle":
      return null;
  }
}

function paneFailureCodeOf(view: PreviewPaneView): CommandErrorCode | null {
  const { screenState } = view;
  if (screenState.status === "error") {
    return screenState.sendRetry === null ? screenState.code : null;
  }
  return screenState.status === "idle" ? view.templateLoadError : null;
}

function previewStatusOf(view: PreviewPaneView): PreviewStatus {
  const { screenState } = view;
  switch (screenState.status) {
    case "idle":
      return view.isPreviewStale ? PREVIEW_STATUSES.STALE : PREVIEW_STATUSES.NOT_GENERATED;
    case "previewing":
      return screenState.previewHtml === null
        ? PREVIEW_STATUSES.GENERATING
        : PREVIEW_STATUSES.UP_TO_DATE;
    case "sending":
      return PREVIEW_STATUSES.SENDING;
    case "sent":
      return PREVIEW_STATUSES.SENT;
    case "error":
      return screenState.sendRetry === null
        ? PREVIEW_STATUSES.PREVIEW_FAILED
        : PREVIEW_STATUSES.SEND_FAILED;
  }
}
