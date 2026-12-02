import mongoose, { Schema } from 'mongoose';
const clientFollowUpSchema = new Schema({
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', index: true },
    followUpDate: { type: Date, required: true, index: true },
    commitmentDate: { type: Date },
    channel: {
        type: String,
        enum: ['Phone', 'Email', 'WhatsApp', 'Meeting', 'Other'],
        default: 'Phone',
    },
    status: {
        type: String,
        enum: ['pending', 'promised', 'completed', 'escalated'],
        default: 'pending',
        index: true,
    },
    notes: { type: String, required: true, trim: true },
    reminderSent: { type: Boolean, default: false },
    reminderSentAt: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true, collection: 'clientFollowUps' });
export const ClientFollowUp = mongoose.model('ClientFollowUp', clientFollowUpSchema);
//# sourceMappingURL=ClientFollowUp.js.map