/** Public URL of a product photo in public/products, respecting Vite's base path. */
export function productPhotoUrl(file: string): string {
  return `${import.meta.env.BASE_URL}products/${file}`;
}
