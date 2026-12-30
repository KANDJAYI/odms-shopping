import StoreShell from "@/components/layout/StoreShell";

// Pages servies depuis le cache, régénérées au plus toutes les minutes
// (et immédiatement après une modification dans l'administration).
export const revalidate = 60;

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <StoreShell>{children}</StoreShell>;
}
