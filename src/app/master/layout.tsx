import { BottomNav } from "@/components/nav";
import { RefreshButton } from "@/components/refresh-button";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-24 md:pb-8 md:pl-56">
      <RefreshButton />
      <div className="max-w-3xl mx-auto px-5 pt-[calc(env(safe-area-inset-top)+3.75rem)] md:pt-8">{children}</div>
      <BottomNav kind="master" />
    </div>
  );
}
