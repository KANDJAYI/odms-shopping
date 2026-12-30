import StoreShell from "@/components/layout/StoreShell";
import AccountSidebar from "@/components/account/AccountSidebar";

export default function CompteLayout({ children }: { children: React.ReactNode }) {
  return (
    <StoreShell>
      <div className="wrap py-6 md:py-12 grid lg:grid-cols-[17rem_1fr] gap-6 lg:gap-10 items-start">
        <aside className="lg:sticky lg:top-24"><AccountSidebar /></aside>
        <div className="min-w-0">{children}</div>
      </div>
    </StoreShell>
  );
}
