import { AppShell } from "@/components/shell/app-shell";
import { HelpBar } from "@/components/shell/help-bar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell area="portal">
      <HelpBar />
      {children}
    </AppShell>
  );
}
