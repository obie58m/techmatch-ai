export interface CartLine {
  productId: string;
  quantity: number;
}

/** Largest quantity of one product a simulated cart line may hold. */
export const MAX_LINE_QUANTITY = 5;
