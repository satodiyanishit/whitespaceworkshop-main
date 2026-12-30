-- Billing documents: quotations rebuilt, invoices, shared payments,
-- document settings, sequences and version history.
-- Existing quotations and their items are converted in place, not dropped.

-- AlterTable
ALTER TABLE `Client` ADD COLUMN `contactPerson` VARCHAR(191) NULL,
    ADD COLUMN `gstin` VARCHAR(191) NULL,
    ADD COLUMN `placeOfSupply` VARCHAR(191) NULL,
    ADD COLUMN `state` VARCHAR(191) NULL,
    ADD COLUMN `stateCode` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `Service` ADD COLUMN `category` VARCHAR(191) NULL,
    ADD COLUMN `defaultRate` DECIMAL(12, 2) NULL,
    ADD COLUMN `unit` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `BillingCase` (
    `id` VARCHAR(191) NOT NULL,
    `clientId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `BillingCase_clientId_idx`(`clientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- ───── Quotation: keep every existing row ─────
-- New columns first, nullable or defaulted, so existing rows stay valid.
ALTER TABLE `Quotation`
    ADD COLUMN `areaRate` DECIMAL(12, 2) NULL,
    ADD COLUMN `areaUnit` VARCHAR(191) NULL,
    ADD COLUMN `billingCaseId` VARCHAR(191) NULL,
    ADD COLUMN `clientAddress` TEXT NULL,
    ADD COLUMN `clientEmail` VARCHAR(191) NULL,
    ADD COLUMN `clientGstin` VARCHAR(191) NULL,
    ADD COLUMN `clientPhone` VARCHAR(191) NULL,
    ADD COLUMN `clientState` VARCHAR(191) NULL,
    ADD COLUMN `clientStateCode` VARCHAR(191) NULL,
    ADD COLUMN `content` JSON NULL,
    ADD COLUMN `discountEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `discountType` ENUM('PERCENT', 'AMOUNT') NOT NULL DEFAULT 'AMOUNT',
    ADD COLUMN `discountValue` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `gstAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `gstEnabled` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `gstRate` DECIMAL(5, 2) NOT NULL DEFAULT 18,
    ADD COLUMN `kind` ENUM('ITEMIZED', 'PROPOSAL') NOT NULL DEFAULT 'ITEMIZED',
    ADD COLUMN `placeOfSupply` VARCHAR(191) NULL,
    ADD COLUMN `projectArea` DECIMAL(12, 2) NULL,
    ADD COLUMN `projectDescription` TEXT NULL,
    ADD COLUMN `projectName` VARCHAR(191) NULL,
    ADD COLUMN `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `taxableAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    ADD COLUMN `validUntil` DATETIME(3) NULL,
    MODIFY `status` ENUM('REMINDER', 'ACCEPTED', 'NOT_ACCEPTED', 'DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'DRAFT';

-- Old flat ₹ discount becomes an enabled AMOUNT discount; the old total was
-- subtotal − discount with no GST, so the money columns follow from it.
ALTER TABLE `Quotation` RENAME COLUMN `discount` TO `discountAmount`;
UPDATE `Quotation` SET
    `discountEnabled` = (`discountAmount` > 0),
    `discountValue`   = `discountAmount`,
    `subtotal`        = `totalAmount` + `discountAmount`,
    `taxableAmount`   = `totalAmount`,
    `updatedAt`       = `createdAt`;

-- Old statuses map onto the new ones.
UPDATE `Quotation` SET `status` = CASE `status`
    WHEN 'REMINDER' THEN 'SENT'
    WHEN 'ACCEPTED' THEN 'APPROVED'
    WHEN 'NOT_ACCEPTED' THEN 'REJECTED'
    ELSE `status` END;
ALTER TABLE `Quotation` MODIFY `status` ENUM('DRAFT', 'SENT', 'APPROVED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'DRAFT';

-- A quotation's own typed terms are kept: they print after the template's
-- terms until the quotation is next saved (see lib/billing/content.ts).
UPDATE `Quotation` SET `content` = JSON_OBJECT('legacyTerms', `terms`)
    WHERE `terms` IS NOT NULL AND TRIM(`terms`) <> '';
ALTER TABLE `Quotation` DROP COLUMN `terms`;

-- Snapshot the linked client's details onto quotations that have one.
UPDATE `Quotation` q JOIN `Client` c ON c.`id` = q.`clientId` SET
    q.`clientAddress` = c.`address`,
    q.`clientEmail`   = c.`email`,
    q.`clientPhone`   = c.`phone`;

-- One billing case per existing quotation.
INSERT INTO `BillingCase` (`id`, `clientId`, `createdAt`)
    SELECT CONCAT('bc_', `id`), `clientId`, `createdAt` FROM `Quotation`;
UPDATE `Quotation` SET `billingCaseId` = CONCAT('bc_', `id`);
ALTER TABLE `Quotation` MODIFY `billingCaseId` VARCHAR(191) NOT NULL;
ALTER TABLE `Quotation` ALTER COLUMN `updatedAt` DROP DEFAULT;

-- ───── QuotationItem: the service name was the printed heading ─────
ALTER TABLE `QuotationItem`
    ADD COLUMN `sortOrder` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `title` VARCHAR(191) NULL,
    ADD COLUMN `unit` VARCHAR(191) NULL,
    MODIFY `description` TEXT NULL,
    MODIFY `quantity` DECIMAL(12, 2) NOT NULL DEFAULT 1;

UPDATE `QuotationItem` i LEFT JOIN `Service` s ON s.`id` = i.`serviceId` SET
    i.`title` = LEFT(COALESCE(s.`name`, i.`description`), 191),
    i.`description` = CASE
        WHEN s.`name` IS NOT NULL AND i.`description` <> s.`name` THEN i.`description`
        WHEN s.`name` IS NULL AND CHAR_LENGTH(i.`description`) > 191 THEN i.`description`
        ELSE NULL END;
ALTER TABLE `QuotationItem` MODIFY `title` VARCHAR(191) NOT NULL;

-- CreateTable
CREATE TABLE `Invoice` (
    `id` VARCHAR(191) NOT NULL,
    `invoiceNumber` VARCHAR(191) NOT NULL,
    `billingCaseId` VARCHAR(191) NOT NULL,
    `quotationId` VARCHAR(191) NULL,
    `clientId` VARCHAR(191) NULL,
    `clientName` VARCHAR(191) NOT NULL,
    `clientAddress` TEXT NULL,
    `clientPhone` VARCHAR(191) NULL,
    `clientEmail` VARCHAR(191) NULL,
    `clientGstin` VARCHAR(191) NULL,
    `clientState` VARCHAR(191) NULL,
    `clientStateCode` VARCHAR(191) NULL,
    `placeOfSupply` VARCHAR(191) NULL,
    `projectName` VARCHAR(191) NULL,
    `reference` VARCHAR(191) NULL,
    `status` ENUM('DRAFT', 'ISSUED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `invoiceDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `dueDate` DATETIME(3) NULL,
    `issuedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelReason` TEXT NULL,
    `gstEnabled` BOOLEAN NOT NULL DEFAULT false,
    `gstRate` DECIMAL(5, 2) NOT NULL DEFAULT 18,
    `discountEnabled` BOOLEAN NOT NULL DEFAULT false,
    `discountType` ENUM('PERCENT', 'AMOUNT') NOT NULL DEFAULT 'AMOUNT',
    `discountValue` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `subtotal` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `discountAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `taxableAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `gstAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `totalAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0,
    `content` JSON NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,
    `deletedById` VARCHAR(191) NULL,

    UNIQUE INDEX `Invoice_invoiceNumber_key`(`invoiceNumber`),
    INDEX `Invoice_deletedAt_idx`(`deletedAt`),
    INDEX `Invoice_billingCaseId_idx`(`billingCaseId`),
    INDEX `Invoice_quotationId_idx`(`quotationId`),
    INDEX `Invoice_clientId_idx`(`clientId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InvoiceItem` (
    `id` VARCHAR(191) NOT NULL,
    `invoiceId` VARCHAR(191) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `quantity` DECIMAL(12, 2) NOT NULL DEFAULT 1,
    `unit` VARCHAR(191) NULL,
    `rate` DECIMAL(12, 2) NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `serviceId` VARCHAR(191) NULL,

    INDEX `InvoiceItem_invoiceId_sortOrder_idx`(`invoiceId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `billingCaseId` VARCHAR(191) NOT NULL,
    `date` DATETIME(3) NOT NULL,
    `mode` ENUM('CASH', 'UPI', 'BANK_TRANSFER', 'SAVING_ACCOUNT', 'CURRENT_ACCOUNT', 'CHEQUE', 'OTHER') NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `reference` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `deletedAt` DATETIME(3) NULL,
    `deletedById` VARCHAR(191) NULL,

    INDEX `Payment_billingCaseId_deletedAt_idx`(`billingCaseId`, `deletedAt`),
    INDEX `Payment_date_idx`(`date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentVersion` (
    `id` VARCHAR(191) NOT NULL,
    `documentType` ENUM('QUOTATION', 'INVOICE') NOT NULL,
    `documentId` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL,
    `snapshot` JSON NOT NULL,
    `reason` TEXT NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `DocumentVersion_documentType_documentId_version_key`(`documentType`, `documentId`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentSetting` (
    `key` VARCHAR(191) NOT NULL,
    `value` JSON NOT NULL,
    `updatedById` VARCHAR(191) NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DocumentSequence` (
    `key` VARCHAR(191) NOT NULL,
    `prefix` VARCHAR(191) NOT NULL,
    `nextNumber` INTEGER NOT NULL DEFAULT 1,
    `padding` INTEGER NOT NULL DEFAULT 4,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `Quotation_billingCaseId_key` ON `Quotation`(`billingCaseId`);

-- CreateIndex
CREATE INDEX `Quotation_clientId_idx` ON `Quotation`(`clientId`);

-- CreateIndex
CREATE INDEX `QuotationItem_quotationId_sortOrder_idx` ON `QuotationItem`(`quotationId`, `sortOrder`);

-- AddForeignKey
ALTER TABLE `BillingCase` ADD CONSTRAINT `BillingCase_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Quotation` ADD CONSTRAINT `Quotation_billingCaseId_fkey` FOREIGN KEY (`billingCaseId`) REFERENCES `BillingCase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_billingCaseId_fkey` FOREIGN KEY (`billingCaseId`) REFERENCES `BillingCase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_quotationId_fkey` FOREIGN KEY (`quotationId`) REFERENCES `Quotation`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_clientId_fkey` FOREIGN KEY (`clientId`) REFERENCES `Client`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Invoice` ADD CONSTRAINT `Invoice_deletedById_fkey` FOREIGN KEY (`deletedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_invoiceId_fkey` FOREIGN KEY (`invoiceId`) REFERENCES `Invoice`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InvoiceItem` ADD CONSTRAINT `InvoiceItem_serviceId_fkey` FOREIGN KEY (`serviceId`) REFERENCES `Service`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_billingCaseId_fkey` FOREIGN KEY (`billingCaseId`) REFERENCES `BillingCase`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_deletedById_fkey` FOREIGN KEY (`deletedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DocumentVersion` ADD CONSTRAINT `DocumentVersion_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

