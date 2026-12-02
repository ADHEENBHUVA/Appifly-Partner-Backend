import { z } from 'zod';
import { CLIENT_STATUSES, CLIENT_TYPES, Client } from '../models/Client.js';
import { ClientFollowUp } from '../models/ClientFollowUp.js';
import { ClientPayment } from '../models/ClientPayment.js';
import { getNextSequence } from '../models/Counter.js';
import { Invoice } from '../models/Invoice.js';
import { PROJECT_STATUSES, Project } from '../models/Project.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
import { toPaise } from '../utils/money.js';
export const createClientSchema = z.object({
    name: z.string().trim().min(2).max(120),
    companyName: z.string().trim().max(150).optional(),
    mobile: z.string().trim().min(7).max(20),
    email: z.string().trim().email(),
    address: z.string().trim().max(500).optional(),
    gstNumber: z.string().trim().max(25).optional(),
    panNumber: z.string().trim().max(20).optional(),
    clientType: z.enum(CLIENT_TYPES).default('Company'),
    status: z.enum(CLIENT_STATUSES).default('active'),
    joiningDate: z.string().optional(),
    openingReceivableRupees: z.coerce.number().min(0).default(0),
    notes: z.string().trim().max(1000).optional(),
});
export const createProjectSchema = z.object({
    clientId: z.string().min(1),
    projectName: z.string().trim().min(2).max(160),
    description: z.string().trim().max(1000).optional(),
    category: z.string().trim().max(100).optional(),
    startDate: z.string().min(1),
    endDate: z.string().optional(),
    contractAmountRupees: z.coerce.number().min(0),
    gstApplicable: z.boolean().default(true),
    gstPercentage: z.coerce.number().min(0).max(100).default(18),
    status: z.enum(PROJECT_STATUSES).default('Confirmed'),
    notes: z.string().trim().max(1000).optional(),
});
export const createFollowUpSchema = z.object({
    clientId: z.string().min(1),
    projectId: z.string().optional(),
    invoiceId: z.string().optional(),
    followUpDate: z.string().min(1),
    commitmentDate: z.string().optional(),
    channel: z.enum(['Phone', 'Email', 'WhatsApp', 'Meeting', 'Other']).default('Phone'),
    status: z.enum(['pending', 'promised', 'completed', 'escalated']).default('pending'),
    notes: z.string().trim().min(2).max(1000),
});
export const listClients = asyncHandler(async (req, res) => {
    const { status, clientType, search } = req.query;
    const filter = {};
    if (status)
        filter.status = status;
    else
        filter.status = { $ne: 'archived' };
    if (clientType)
        filter.clientType = clientType;
    if (search) {
        const regex = { $regex: search, $options: 'i' };
        filter.$or = [{ name: regex }, { companyName: regex }, { clientCode: regex }, { email: regex }];
    }
    const clients = await Client.find(filter).sort({ createdAt: -1 }).lean();
    const ids = clients.map((c) => c._id);
    const [projects, invoices, payments] = await Promise.all([
        Project.find({ clientId: { $in: ids } }).select('clientId totalProjectAmountPaise outstandingAmountPaise').lean(),
        Invoice.find({ clientId: { $in: ids }, paymentStatus: { $ne: 'cancelled' } })
            .select('clientId totalAmountPaise paidAmountPaise outstandingAmountPaise')
            .lean(),
        ClientPayment.find({ clientId: { $in: ids }, status: 'approved' })
            .select('clientId amountPaise')
            .lean(),
    ]);
    const data = clients.map((c) => {
        const cid = String(c._id);
        const cProjects = projects.filter((p) => String(p.clientId) === cid);
        const cInvoices = invoices.filter((i) => String(i.clientId) === cid);
        const cPayments = payments.filter((p) => String(p.clientId) === cid);
        return {
            ...c,
            metrics: {
                projectsCount: cProjects.length,
                totalInvoicedPaise: cInvoices.reduce((s, i) => s + i.totalAmountPaise, 0),
                totalReceivedPaise: cPayments.reduce((s, p) => s + p.amountPaise, 0),
                outstandingPaise: cInvoices.reduce((s, i) => s + i.outstandingAmountPaise, 0),
            },
        };
    });
    res.json({ success: true, data });
});
export const getClientById = asyncHandler(async (req, res) => {
    const client = await Client.findById(req.params.id).lean();
    if (!client)
        throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
    const [projects, invoices, payments, followUps] = await Promise.all([
        Project.find({ clientId: client._id }).sort({ createdAt: -1 }).lean(),
        Invoice.find({ clientId: client._id }).sort({ invoiceDate: -1 }).lean(),
        ClientPayment.find({ clientId: client._id }).sort({ paymentDate: -1 }).lean(),
        ClientFollowUp.find({ clientId: client._id }).sort({ followUpDate: -1 }).lean(),
    ]);
    res.json({
        success: true,
        data: { client, projects, invoices, payments, followUps },
    });
});
export const createClient = asyncHandler(async (req, res) => {
    const body = req.body;
    const seq = await getNextSequence('client_code');
    const clientCode = `CLT-${String(seq).padStart(3, '0')}`;
    const client = await Client.create({
        clientCode,
        name: body.name,
        companyName: body.companyName,
        mobile: body.mobile,
        email: body.email.toLowerCase().trim(),
        address: body.address,
        gstNumber: body.gstNumber,
        panNumber: body.panNumber,
        clientType: body.clientType,
        status: body.status,
        joiningDate: body.joiningDate ? new Date(body.joiningDate) : new Date(),
        openingReceivablePaise: toPaise(body.openingReceivableRupees || 0),
        notes: body.notes,
        createdBy: req.user._id,
    });
    await recordAuditLog({
        module: 'clients',
        action: 'create',
        entityType: 'Client',
        entityId: client._id,
        entityRef: client.clientCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        updatedValues: { clientCode: client.clientCode, name: client.name, email: client.email },
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.status(201).json({ success: true, data: client });
});
export const updateClient = asyncHandler(async (req, res) => {
    const client = await Client.findById(req.params.id);
    if (!client)
        throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
    const body = req.body;
    if (body.name !== undefined)
        client.name = body.name;
    if (body.companyName !== undefined)
        client.companyName = body.companyName;
    if (body.mobile !== undefined)
        client.mobile = body.mobile;
    if (body.email !== undefined)
        client.email = body.email.toLowerCase().trim();
    if (body.address !== undefined)
        client.address = body.address;
    if (body.gstNumber !== undefined)
        client.gstNumber = body.gstNumber;
    if (body.panNumber !== undefined)
        client.panNumber = body.panNumber;
    if (body.clientType !== undefined)
        client.clientType = body.clientType;
    if (body.status !== undefined)
        client.status = body.status;
    if (body.notes !== undefined)
        client.notes = body.notes;
    await client.save();
    res.json({ success: true, data: client });
});
export const archiveClient = asyncHandler(async (req, res) => {
    const client = await Client.findById(req.params.id);
    if (!client)
        throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
    client.status = 'archived';
    await client.save();
    await recordAuditLog({
        module: 'clients',
        action: 'update',
        entityType: 'Client',
        entityId: client._id,
        entityRef: client.clientCode,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        updatedValues: { status: 'archived' },
        reason: 'Client archived (financial history preserved)',
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
    });
    res.json({ success: true, data: client });
});
// Projects
export const listProjects = asyncHandler(async (req, res) => {
    const { clientId, status, search } = req.query;
    const filter = {};
    if (clientId)
        filter.clientId = clientId;
    if (status)
        filter.status = status;
    if (search) {
        filter.$or = [
            { projectName: { $regex: search, $options: 'i' } },
            { projectCode: { $regex: search, $options: 'i' } },
        ];
    }
    const projects = await Project.find(filter)
        .populate('clientId', 'clientCode name companyName')
        .sort({ createdAt: -1 })
        .lean();
    res.json({ success: true, data: projects });
});
export const createProject = asyncHandler(async (req, res) => {
    const body = req.body;
    const client = await Client.findById(body.clientId);
    if (!client)
        throw new AppError('Client not found', 404, 'CLIENT_NOT_FOUND');
    const seq = await getNextSequence('project_code');
    const projectCode = `PRJ-${String(seq).padStart(3, '0')}`;
    const contractPaise = toPaise(body.contractAmountRupees);
    const gstPct = body.gstApplicable ? Number(body.gstPercentage || 0) : 0;
    const gstPaise = body.gstApplicable ? Math.round((contractPaise * gstPct) / 100) : 0;
    const totalPaise = contractPaise + gstPaise;
    const project = await Project.create({
        projectCode,
        clientId: client._id,
        projectName: body.projectName,
        description: body.description,
        category: body.category,
        startDate: new Date(body.startDate),
        endDate: body.endDate ? new Date(body.endDate) : undefined,
        contractAmountPaise: contractPaise,
        gstApplicable: Boolean(body.gstApplicable),
        gstPercentage: gstPct,
        gstAmountPaise: gstPaise,
        totalProjectAmountPaise: totalPaise,
        receivedAmountPaise: 0,
        refundedAmountPaise: 0,
        outstandingAmountPaise: totalPaise,
        status: body.status,
        notes: body.notes,
        createdBy: req.user._id,
    });
    res.status(201).json({ success: true, data: project });
});
export const updateProjectStatus = asyncHandler(async (req, res) => {
    const project = await Project.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    if (!project)
        throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
    res.json({ success: true, data: project });
});
// Follow-ups
export const listFollowUps = asyncHandler(async (req, res) => {
    const { clientId, status } = req.query;
    const filter = {};
    if (clientId)
        filter.clientId = clientId;
    if (status)
        filter.status = status;
    const items = await ClientFollowUp.find(filter)
        .populate('clientId', 'clientCode name companyName mobile email')
        .populate('projectId', 'projectCode projectName')
        .populate('invoiceId', 'invoiceNumber totalAmountPaise outstandingAmountPaise')
        .sort({ followUpDate: -1 })
        .lean();
    res.json({ success: true, data: items });
});
export const createFollowUp = asyncHandler(async (req, res) => {
    const body = req.body;
    const item = await ClientFollowUp.create({
        clientId: body.clientId,
        projectId: body.projectId || undefined,
        invoiceId: body.invoiceId || undefined,
        followUpDate: new Date(body.followUpDate),
        commitmentDate: body.commitmentDate ? new Date(body.commitmentDate) : undefined,
        channel: body.channel,
        status: body.status,
        notes: body.notes,
        createdBy: req.user._id,
    });
    res.status(201).json({ success: true, data: item });
});
//# sourceMappingURL=clientController.js.map