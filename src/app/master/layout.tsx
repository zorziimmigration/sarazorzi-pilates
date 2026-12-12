import { BottomNav } from "@/components/nav";
import { TopBar } from "@/components/top-bar";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
    <TopBar />
    <div className="pb-24 md:pb-8 md:pl-56">
      <div className="max-w-3xl mx-auto px-4 md:px-5 pt-5 md:pt-8">{children}</div>
      <BottomNav kind="master" />
    </div>
    </>
  );
}
