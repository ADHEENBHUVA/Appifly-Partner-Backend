import { CashAccount } from '../models/CashAccount.js';
import { CompanySettings } from '../models/CompanySettings.js';
import { FinancialYear } from '../models/FinancialYear.js';
import { User } from '../models/User.js';
import { hashPassword } from '../services/authService.js';
/**
 * Ensures core system configuration and primary Master Admin account
 * (admin@gmail.com / Admin@123) exist on server startup.
 */
export async function ensureBootstrapData() {
    const settingsCount = await CompanySettings.countDocuments();
    if (settingsCount === 0) {
        await CompanySettings.create({
            companyName: 'Apex Partners & Co.',
            legalName: 'Apex Partners & Co. LLP',
            financialYearStartMonth: 4,
        });
    }
    const fyCount = await FinancialYear.countDocuments();
    if (fyCount === 0) {
        await FinancialYear.create({
            label: '2026-27',
            startDate: new Date('2026-04-01T00:00:00.000Z'),
            endDate: new Date('2027-03-31T23:59:59.999Z'),
            status: 'open',
            isCurrent: true,
        });
    }
    let masterAdmin = await User.findOne({ email: 'admin@gmail.com' });
    if (!masterAdmin) {
        const passwordHash = await hashPassword('Admin@123');
        masterAdmin = await User.create({
            name: 'Master Admin',
            email: 'admin@gmail.com',
            passwordHash,
            role: 'Master Admin',
            isActive: true,
        });
        console.log('Initialized primary Master Admin account: admin@gmail.com');
    }
    else if (!masterAdmin.isActive || masterAdmin.role !== 'Master Admin') {
        masterAdmin.isActive = true;
        masterAdmin.role = 'Master Admin';
        await masterAdmin.save();
    }
    const cashCount = await CashAccount.countDocuments();
    if (cashCount === 0) {
        await CashAccount.create({
            accountCode: 'CASH-001',
            accountName: 'Company Main Cash Account',
            custodianName: masterAdmin.name,
            openingBalancePaise: 0,
            currentBalancePaise: 0,
            createdBy: masterAdmin._id,
        });
    }
}
//# sourceMappingURL=bootstrap.js.map