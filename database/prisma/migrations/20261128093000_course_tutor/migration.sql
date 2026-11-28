ALTER TABLE "AIConversation" ADD COLUMN "courseId" TEXT;
CREATE INDEX "AIConversation_courseId_idx" ON "AIConversation"("courseId");
ALTER TABLE "AIConversation" ADD CONSTRAINT "AIConversation_courseId_fkey"
    FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE SET NULL ON UPDATE CASCADE;
