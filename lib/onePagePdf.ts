import { pagesPdf } from "@/lib/pagesPdf";

/** A one-page US letter PDF holding a single JPEG that fills the page. */
export const onePagePdf = (jpg: Uint8Array, w: number, h: number): Blob => pagesPdf([{ jpg, w, h }]);
