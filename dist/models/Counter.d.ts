import mongoose, { ClientSession, Document } from 'mongoose';
export interface ICounter extends Document<string> {
    _id: string;
    seq: number;
}
export declare const Counter: mongoose.Model<ICounter, {}, {}, {}, mongoose.Document<unknown, {}, ICounter, {}, {}> & ICounter & Required<{
    _id: string;
}> & {
    __v: number;
}, any>;
export declare function getNextSequence(key: string, session?: ClientSession | null): Promise<number>;
