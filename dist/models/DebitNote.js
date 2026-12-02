import mongoose, { Schema } from 'mongoose';
const debitNoteSchema = new Schema({
    noteNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    noteDate: { type: Date, required: true },
    financialYear: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    reason: { type: String, required: true, trim: true },
    status: { type: String, enum: ['active', 'cancelled'], default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'debitNotes' });
export const DebitNote = mongoose.model('DebitNote', debitNoteSchema);
//# sourceMappingURL=DebitNote.js.map