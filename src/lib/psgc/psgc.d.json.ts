// The PSA list is about 2 MB; declaring its shape here stops TypeScript from inferring a type for every entry.
import type { PsgcData } from "./model";
declare const data: PsgcData;
export default data;
