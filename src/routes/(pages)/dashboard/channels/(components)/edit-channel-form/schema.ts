import { m } from "#i18n/messages.js";
import { z } from "zod";

export const formSchema = z.object({
  id: z.string(),
  names: z
    .record(
      z.string(),
      z
        .string()
        .min(2, m["channels.add.fields.name.errors.length"]())
        .max(50, m["channels.add.fields.name.errors.length"]()),
    )
    .optional(),
  descriptions: z.record(z.string(), z.string()).optional(),
  agentIds: z.array(z.string()).optional(),
  staffIds: z.array(z.string()).optional(),
  isPublic: z.boolean().optional(),
  requiresConfirmation: z.boolean().optional(),
  slotTemplates: z
    .array(
      z.object({
        id: z.string().optional(),
        weekdays: z.number().int().min(0).max(127).default(15),
        from: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/),
        to: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/),
        duration: z.number().int().min(1).max(1440),
      }),
    )
    .optional(),
  deadlines: z
    .object({
      bookMinAhead: z
        .object({
          type: z.literal("duration"),
          value: z.number().int().min(1).max(60),
          unit: z.enum(["minutes", "hours", "days", "weeks", "months"]),
        })
        .optional(),
      bookMaxAhead: z
        .object({
          type: z.literal("duration"),
          value: z.number().int().min(1).max(60),
          unit: z.enum(["minutes", "hours", "days", "weeks", "months"]),
        })
        .optional(),
    })
    .optional(),
});

export type FormSchema = typeof formSchema;
