import mongoose, { Document, Schema } from "mongoose";

export interface CounterDocument extends Document {
  key: string;
  seq: number;
}

const counterSchema = new Schema<CounterDocument>(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, required: true, default: 0 },
  },
  { collection: "counters" }
);

export const CounterModel =
  (mongoose.models.Counter as mongoose.Model<CounterDocument>) ||
  mongoose.model<CounterDocument>("Counter", counterSchema);

export async function getNextSequence(key: string): Promise<number> {
  const updated = await CounterModel.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return updated.seq;
}
