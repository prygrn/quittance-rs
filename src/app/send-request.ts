import type { BlindCopy } from "../shared/gateway/api";
import type { PreviewRequest } from "./screen-state";

/** Envoi d'une quittance prévisualisée, avec la copie cachée choisie au moment de l'envoi. */
export interface SendRequest extends PreviewRequest {
  readonly blindCopy: BlindCopy;
}
