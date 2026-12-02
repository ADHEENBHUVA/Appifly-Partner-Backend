import mongoose, { Schema } from 'mongoose';
const partnerBankDetailsSchema = new Schema({
    accountHolderName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    branch: { type: String, trim: true },
    upiId: { type: String, trim: true },
}, { _id: false });
const partnerSchema = new Schema({
    partnerCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    profilePhotoUrl: { type: String, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    address: { type: String, trim: true },
    joiningDate: { type: Date, required: true },
    initialCapitalPaise: { type: Number, required: true, min: 0, default: 0 },
    partnershipPercentage: { type: Number, required: true, min: 0, max: 100 },
    bankDetails: { type: partnerBankDetailsSchema, default: undefined },
    panNumber: { type: String, trim: true, uppercase: true },
    status: { type: String, enum: ['active', 'inactive', 'exited'], default: 'active', index: true },
    notes: { type: String, trim: true },
    isDeleted: { type: Boolean, default: false, index: true },
    deletedAt: { type: Date },
    deletedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'partners' });
export const Partner = mongoose.model('Partner', partnerSchema);
//# sourceMappingURL=Partner.js.map