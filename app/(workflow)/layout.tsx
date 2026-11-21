import { WorkflowLayoutClient } from "@/components/workflow-layout-client";

export default function WorkflowLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <WorkflowLayoutClient>{children}</WorkflowLayoutClient>
    </div>
  );
}
