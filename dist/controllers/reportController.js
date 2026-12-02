import { recordAuditLog } from '../services/auditService.js';
import { buildReportData, REPORT_TYPES, renderReportCsv, renderReportExcel, renderReportPdf, } from '../services/reportService.js';
import { AppError, asyncHandler } from '../utils/errors.js';
export const getReport = asyncHandler(async (req, res) => {
    const reportType = req.params.type;
    if (!REPORT_TYPES.includes(reportType)) {
        throw new AppError(`Unsupported report type: ${reportType}`, 400, 'INVALID_REPORT_TYPE');
    }
    const { partnerId, financialYear, startDate, endDate, month, year, format = 'json' } = req.query;
    const report = await buildReportData(reportType, {
        partnerId,
        financialYear,
        startDate,
        endDate,
        month,
        year,
    });
    if (format !== 'json') {
        if (req.permissions?.reports?.export !== true) {
            throw new AppError('Insufficient permissions: requires reports.export', 403, 'FORBIDDEN');
        }
        await recordAuditLog({
            module: 'reports',
            action: 'export',
            entityType: 'Report',
            entityRef: `${reportType}.${format}`,
            actorId: req.user._id,
            actorName: req.user.name,
            actorRole: req.user.role,
            updatedValues: { reportType, format, financialYear, partnerId },
            ipAddress: req.ip,
            userAgent: req.headers['user-agent'],
        });
    }
    if (format === 'pdf') {
        const pdfBuffer = await renderReportPdf(report);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}-${report.generatedDate}.pdf"`);
        res.send(pdfBuffer);
        return;
    }
    if (format === 'excel' || format === 'xlsx') {
        const xlsxBuffer = await renderReportExcel(report);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}-${report.generatedDate}.xlsx"`);
        res.send(xlsxBuffer);
        return;
    }
    if (format === 'csv') {
        const csv = renderReportCsv(report);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${reportType}-${report.generatedDate}.csv"`);
        res.send(csv);
        return;
    }
    res.json({ success: true, data: report });
});
//# sourceMappingURL=reportController.js.map