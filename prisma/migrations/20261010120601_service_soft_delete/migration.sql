-- AlterTable
ALTER TABLE `Service` ADD COLUMN `deletedAt` DATETIME(3) NULL,
    ADD COLUMN `deletedById` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `Service_deletedAt_idx` ON `Service`(`deletedAt`);

-- AddForeignKey
ALTER TABLE `Service` ADD CONSTRAINT `Service_deletedById_fkey` FOREIGN KEY (`deletedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

