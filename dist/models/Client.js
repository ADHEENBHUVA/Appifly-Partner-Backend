import mongoose, { Schema } from 'mongoose';
export const CLIENT_TYPES = ['Individual', 'Company', 'LLP', 'Partnership', 'Government', 'Other'];
export const CLIENT_STATUSES = ['active', 'inactive', 'archived'];
const clientSchema = new Schema({
    clientCode: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true, index: true },
    companyName: { type: String, trim: true, index: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    address: { type: String, trim: true },
    gstNumber: { type: String, trim: true, uppercase: true },
    panNumber: { type: String, trim: true, uppercase: true },
    clientType: { type: String, enum: CLIENT_TYPES, default: 'Company' },
    status: { type: String, enum: CLIENT_STATUSES, default: 'active', index: true },
    joiningDate: { type: Date, required: true, default: Date.now },
    openingReceivablePaise: { type: Number, default: 0 },
    advanceBalancePaise: { type: Number, default: 0, min: 0 },
    notes: { type: String, trim: true },
    documentIds: [{ type: Schema.Types.ObjectId, ref: 'DocumentRecord' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true, collection: 'clients' });
export const Client = mongoose.model('Client', clientSchema);
//# sourceMappingURL=Client.js.map