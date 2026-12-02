import { z } from 'zod';
const bankDetailsSchema = z
    .object({
    accountHolderName: z.string().trim().optional(),
    bankName: z.string().trim().optional(),
    accountNumber: z.string().trim().optional(),
    ifscCode: z.string().trim().optional(),
    branch: z.string().trim().optional(),
    upiId: z.string().trim().optional(),
})
    .optional();
export const createPartnerSchema = z.object({
    name: z.string().trim().min(2).max(120),
    profilePhotoUrl: z.string().trim().optional(),
    mobile: z.string().trim().min(7).max(20),
    email: z.string().trim().email(),
    address: z.string().trim().max(500).optional(),
    joiningDate: z.string().min(1),
    initialCapitalRupees: z.coerce.number().min(0).default(0),
    partnershipPercentage: z.coerce.number().min(0).max(100),
    bankDetails: bankDetailsSchema,
    panNumber: z.string().trim().max(20).optional(),
    status: z.enum(['active', 'inactive', 'exited']).optional().default('active'),
    notes: z.string().trim().max(1000).optional(),
    fundInitialCapitalNow: z.boolean().optional().default(false),
    initialPaymentMethod: z.enum(['Cash', 'Bank', 'UPI', 'Other']).optional(),
    initialBankAccountId: z.string().optional(),
    initialCashAccountId: z.string().optional(),
    initialReferenceNumber: z.string().trim().optional(),
});
export const updatePartnerSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    profilePhotoUrl: z.string().trim().optional(),
    mobile: z.string().trim().min(7).max(20).optional(),
    email: z.string().trim().email().optional(),
    address: z.string().trim().max(500).optional(),
    joiningDate: z.string().optional(),
    initialCapitalRupees: z.coerce.number().min(0).optional(),
    partnershipPercentage: z.coerce.number().min(0).max(100).optional(),
    bankDetails: bankDetailsSchema,
    panNumber: z.string().trim().max(20).optional(),
    status: z.enum(['active', 'inactive', 'exited']).optional(),
    notes: z.string().trim().max(1000).optional(),
});
//# sourceMappingURL=partnerValidators.js.map