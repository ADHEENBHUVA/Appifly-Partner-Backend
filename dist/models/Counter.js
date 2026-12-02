import mongoose, { Schema } from 'mongoose';
const counterSchema = new Schema({
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
}, { collection: 'counters' });
export const Counter = mongoose.model('Counter', counterSchema);
export async function getNextSequence(key, session) {
    const updated = await Counter.findByIdAndUpdate(key, { $inc: { seq: 1 } }, { new: true, upsert: true, session: session || undefined });
    return updated.seq;
}
//# sourceMappingURL=Counter.js.map