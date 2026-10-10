-- Old statuses map onto the new three: anything still in progress becomes
-- REMINDER, a rejection becomes NOT_ACCEPTED, accepted stays accepted.
ALTER TABLE `Quotation` MODIFY `status` VARCHAR(32) NOT NULL DEFAULT 'DRAFT';
UPDATE `Quotation` SET `status` = 'REMINDER' WHERE `status` IN ('DRAFT', 'SENT');
UPDATE `Quotation` SET `status` = 'NOT_ACCEPTED' WHERE `status` = 'REJECTED';

