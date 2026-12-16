import "server-only";
import data from "./psgc.json";
import { createPsgc } from "./model";

// The whole list lives on the server (about 42,000 barangays). The browser asks /api/psgc for one level at a time.
export const psgc = createPsgc(data);
