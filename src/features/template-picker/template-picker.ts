import type { CommandErrorCode, TemplateInfo } from "../../shared/gateway/api";
import { createOption } from "../../shared/dom/create-option";
import { requireElement } from "../../shared/dom/require-element";
import { toCommandErrorCode } from "../../shared/domain/to-command-error-code";

const LOG_CODES = {
  TEMPLATE_LISTING_FAILED: "UI_TEMPLATE_LISTING_FAILED",
  NO_TEMPLATE: "UI_NO_TEMPLATE",
} as const;

export interface TemplatePickerOptions {
  readonly root: ParentNode;
  /** Commande du backend qui liste les modèles, dans l'ordre d'affichage. */
  readonly listTemplates: () => Promise<readonly TemplateInfo[]>;
  /** Signale les modèles affichés dans la liste. */
  readonly onTemplatesListed: (templates: readonly TemplateInfo[]) => void;
  /** Signale l'échec du chargement ; une liste vide donne le code `template`. */
  readonly onTemplateListingFailed: (code: CommandErrorCode) => void;
}

export interface TemplatePicker {
  /** Charge la liste des modèles et l'affiche ; la promesse se résout une fois l'issue signalée. */
  readonly loadTemplates: () => Promise<void>;
  readonly selectedTemplateId: () => string;
  readonly selectTemplate: (templateId: string) => void;
}

/** Branche la liste des modèles de quittance. */
export function mountTemplatePicker(options: TemplatePickerOptions): TemplatePicker {
  const templateSelect = requireElement({
    root: options.root,
    selector: "#template",
    type: HTMLSelectElement,
  });

  const loadTemplates = async (): Promise<void> => {
    try {
      const templates = await options.listTemplates();
      if (templates.length === 0) {
        console.error(`[${LOG_CODES.NO_TEMPLATE}] the backend lists no receipt template`);
        options.onTemplateListingFailed("template");
        return;
      }
      const ownerDocument = templateSelect.ownerDocument;
      templateSelect.replaceChildren(
        ...templates.map((template) =>
          createOption({ ownerDocument, value: template.id, label: template.label }),
        ),
      );
      options.onTemplatesListed(templates);
    } catch (reason: unknown) {
      console.error(
        `[${LOG_CODES.TEMPLATE_LISTING_FAILED}] template listing command failed`,
        reason,
      );
      options.onTemplateListingFailed(toCommandErrorCode(reason));
    }
  };

  return {
    loadTemplates,
    selectedTemplateId: () => templateSelect.value,
    selectTemplate: (templateId) => {
      templateSelect.value = templateId;
    },
  };
}
