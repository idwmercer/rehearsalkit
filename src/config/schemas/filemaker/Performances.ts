/**
 * Put your custom overrides or transformations here.
 * Changes to this file will NOT be overwritten.
 */
import { z } from "zod/v4";
import { ZPerformances as ZPerformances_generated } from "./generated/Performances";

export const ZPerformances = ZPerformances_generated;

export type TPerformances = z.infer<typeof ZPerformances>;
