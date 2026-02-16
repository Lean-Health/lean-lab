import { WorkflowLayoutClient } from "@/components/workflow-layout-client";
import { PathologistSidebar } from "@/components/workflow/PathologistSidebar";

export default function WorkflowLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative h-screen w-full">
      <PathologistSidebar />
      <div className="h-full pl-20">
        <WorkflowLayoutClient>{children}</WorkflowLayoutClient>
      </div>
    </div>
  );
}

