import { AppSidebar } from "@/components/app-sidebar";

export default function WorkflowLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen w-full">
      <AppSidebar />
      <main className="flex-1 overflow-auto bg-white dark:bg-zinc-950">
        {children}
      </main>
    </div>
  );
}
