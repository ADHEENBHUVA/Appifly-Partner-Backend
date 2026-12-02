import mongoose, { ClientSession, Document, Schema } from 'mongoose';

export interface ICounter extends Document<string> {
  _id: string;
  seq: number;
}

const counterSchema = new Schema<ICounter>(
  {
    _id: { type: String, required: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { collection: 'counters' },
);

export const Counter = mongoose.model<ICounter>('Counter', counterSchema);

export async function getNextSequence(
  key: string,
  session?: ClientSession | null,
): Promise<number> {
  const updated = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true, session: session || undefined },
  );
  return updated.seq;
}
