import { WorkflowLayoutClient } from "@/components/workflow-layout-client";
import { RoleBasedSidebar } from "@/components/workflow/RoleBasedSidebar";

export default function WorkflowLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative h-screen w-full">
      <RoleBasedSidebar />
      <div className="h-full pl-20 print:pl-0">
        <WorkflowLayoutClient>{children}</WorkflowLayoutClient>
      </div>
    </div>
  );
}

