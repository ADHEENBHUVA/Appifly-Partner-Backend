import mongoose, { ClientSession } from 'mongoose';
import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { UserRole } from '../config/permissions.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { Notification, NotificationType } from '../models/Notification.js';
import { User } from '../models/User.js';

let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter | null {
  if (transporter) return transporter;
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) return null;
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT || 587,
    secure: (env.SMTP_PORT || 587) === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });
  return transporter;
}

export interface NotifyInput {
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: mongoose.Types.ObjectId | string;
  roles?: UserRole[];
  userIds?: Array<mongoose.Types.ObjectId | string>;
  excludeUserId?: mongoose.Types.ObjectId | string;
  session?: ClientSession | null;
}

export async function notifyUsers(input: NotifyInput): Promise<void> {
  const query: Record<string, unknown> = { isActive: true };
  if (input.userIds && input.userIds.length > 0) {
    query._id = { $in: input.userIds };
  } else if (input.roles && input.roles.length > 0) {
    query.role = { $in: input.roles };
  } else {
    query.role = { $in: ['Super Admin', 'Admin', 'Accountant'] };
  }

  const users = await User.find(query)
    .select('_id email name')
    .session(input.session || null)
    .lean();

  const filtered = users.filter(
    (u) => !input.excludeUserId || String(u._id) !== String(input.excludeUserId),
  );
  if (filtered.length === 0) return;

  const settings = await CompanySettings.findOne().session(input.session || null).lean();
  const shouldSendEmail = Boolean(settings?.emailNotificationsEnabled && getTransporter());

  const docs = filtered.map((u) => ({
    userId: u._id,
    type: input.type,
    title: input.title,
    message: input.message,
    entityType: input.entityType,
    entityId: input.entityId,
    isRead: false,
    emailSent: false,
  }));

  await Notification.insertMany(docs, { session: input.session || undefined });

  if (shouldSendEmail) {
    const mail = getTransporter();
    if (mail) {
      await Promise.allSettled(
        filtered.map((u) =>
          mail.sendMail({
            from: env.SMTP_FROM,
            to: u.email,
            subject: `[${settings?.companyName || 'PartnerLedger'}] ${input.title}`,
            text: input.message,
          }),
        ),
      );
    }
  }
}

export async function sendPartnerWithdrawalEmail(params: {
  partnerEmail: string;
  partnerName: string;
  amountFormatted: string;
  transactionNumber: string;
  category: string;
  paymentMethod: string;
  transactionDate: Date;
  description: string;
}): Promise<boolean> {
  const mail = getTransporter();
  if (!mail || !params.partnerEmail) return false;

  const settings = await CompanySettings.findOne().lean();
  const companyName = settings?.companyName || 'PartnerLedger';
  const dateStr = new Date(params.transactionDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  try {
    await mail.sendMail({
      from: env.SMTP_FROM,
      to: params.partnerEmail,
      subject: `[${companyName}] Withdrawal Alert: ${params.amountFormatted} (${params.transactionNumber})`,
      text: [
        `Dear ${params.partnerName},`,
        '',
        `This is an automated notification that you have withdrawn ${params.amountFormatted} from ${companyName}.`,
        '',
        `Transaction #: ${params.transactionNumber}`,
        `Category: ${params.category}`,
        `Payment Method: ${params.paymentMethod}`,
        `Date: ${dateStr}`,
        `Description: ${params.description}`,
        '',
        `Regards,`,
        companyName,
      ].join('\n'),
    });
    return true;
  } catch (err) {
    console.error('Failed to send partner withdrawal email:', err);
    return false;
  }
}
