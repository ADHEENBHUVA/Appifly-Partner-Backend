import mongoose, { Document } from 'mongoose';
export declare const CLIENT_TYPES: readonly ["Individual", "Company", "LLP", "Partnership", "Government", "Other"];
export type ClientType = (typeof CLIENT_TYPES)[number];
export declare const CLIENT_STATUSES: readonly ["active", "inactive", "archived"];
export type ClientStatus = (typeof CLIENT_STATUSES)[number];
export interface IClient extends Document {
    _id: mongoose.Types.ObjectId;
    clientCode: string;
    name: string;
    companyName?: string;
    mobile: string;
    email: string;
    address?: string;
    gstNumber?: string;
    panNumber?: string;
    clientType: ClientType;
    status: ClientStatus;
    joiningDate: Date;
    openingReceivablePaise: number;
    advanceBalancePaise: number;
    notes?: string;
    documentIds: mongoose.Types.ObjectId[];
    createdBy?: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}
export declare const Client: mongoose.Model<IClient, {}, {}, {}, mongoose.Document<unknown, {}, IClient, {}, {}> & IClient & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
