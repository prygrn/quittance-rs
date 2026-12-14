export interface ElementLookup<T extends Element> {
  readonly root: ParentNode;
  readonly selector: string;
  readonly type: new () => T;
}

/**
 * Retrouve l'élément `selector` dans `root` ; lève une erreur explicite si le balisage
 * de `index.html` ne correspond plus à ce que l'écran attend.
 */
export function requireElement<T extends Element>(lookup: ElementLookup<T>): T {
  const element = lookup.root.querySelector(lookup.selector);
  if (!(element instanceof lookup.type)) {
    throw new Error(
      `[UI_MARKUP_MISMATCH] receipt screen expects ${lookup.selector} to be a ${lookup.type.name}, found ${element?.tagName ?? "nothing"}`,
    );
  }
  return element;
}
