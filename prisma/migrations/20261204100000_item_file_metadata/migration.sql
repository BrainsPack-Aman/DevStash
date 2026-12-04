-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "fileFormat" TEXT,
ADD COLUMN     "fileMimeType" TEXT,
ADD COLUMN     "filePublicId" TEXT,
ADD COLUMN     "fileResourceType" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Item_filePublicId_key" ON "Item"("filePublicId");
