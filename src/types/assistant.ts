/** Which product set from an answer the catalog grid is showing. */
export type ProductPickKind = 'answer' | 'matches';

export interface ProductPick {
  ids: string[];
  /** The question the products came from. */
  label: string;
  kind: ProductPickKind;
}
