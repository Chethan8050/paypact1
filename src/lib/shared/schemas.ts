import { z } from "zod";
import { USER_ROLES } from "./types";

const MAX_SAFE_PAISE = BigInt(Number.MAX_SAFE_INTEGER);
const positivePaiseSchema = z.union([
  z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  z
    .string()
    .regex(/^\d+$/)
    .refine((value) => BigInt(value) > 0n && BigInt(value) <= MAX_SAFE_PAISE, {
      message: "Amount is outside the supported range",
    }),
]);
const nonNegativePaiseSchema = z.union([
  z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  z
    .string()
    .regex(/^\d+$/)
    .refine((value) => BigInt(value) <= MAX_SAFE_PAISE, {
      message: "Amount is outside the supported range",
    }),
]);

export const emailSchema = z.string().email().max(255);
export const passwordSchema = z.string().min(8).max(128);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().min(1).max(120),
  role: z.enum(USER_ROLES),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const googleAuthSchema = z.object({
  credential: z.string().min(1).max(8192),
  role: z.enum(USER_ROLES).optional(),
});

export const bankDetailsSchema = z.object({
  accountHolderName: z.string().min(1).max(120),
  accountNumber: z.string().min(8).max(32).regex(/^\d+$/),
  ifsc: z
    .string()
    .length(11)
    .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/i),
  bankName: z.string().min(1).max(120),
});

export const milestoneInputSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  amountPaise: positivePaiseSchema,
  dueAt: z.string().datetime().optional(),
});

export const createProjectSchema = z
  .object({
    title: z.string().min(1).max(200),
    description: z.string().max(5000).optional(),
    freelancerEmail: emailSchema,
    totalAmountPaise: positivePaiseSchema,
    milestones: z.array(milestoneInputSchema).min(1).max(50),
  })
  .superRefine((data, ctx) => {
    const total = BigInt(data.totalAmountPaise);
    const sum = data.milestones.reduce((acc, m) => acc + BigInt(m.amountPaise), 0n);
    if (sum !== total) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Milestone amounts must sum to totalAmountPaise",
        path: ["milestones"],
      });
    }
  });

export const submitMilestoneSchema = z
  .object({
    link: z.string().url().optional(),
    note: z.string().max(2000).optional(),
  })
  .refine((v) => Boolean(v.link), {
    message: "Provide a link when no file is uploaded",
    path: ["link"],
  });

export const revisionSchema = z.object({
  note: z.string().min(1).max(2000),
});

export const terminateProposeSchema = z.object({
  freelancerAmountPaise: nonNegativePaiseSchema,
  note: z.string().max(2000).optional(),
});

export const terminateConfirmSchema = z.object({
  freelancerAmountPaise: nonNegativePaiseSchema,
});

export const waitlistSchema = z.object({
  email: emailSchema,
  role: z.enum(USER_ROLES),
  name: z.string().max(120).optional(),
});

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type BankDetailsInput = z.infer<typeof bankDetailsSchema>;
export type WaitlistInput = z.infer<typeof waitlistSchema>;