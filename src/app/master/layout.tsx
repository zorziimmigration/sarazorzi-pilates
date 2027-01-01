import { BottomNav } from "@/components/nav";
import { AppScroll } from "@/components/app-scroll";
import { BackButton, NavMemory } from "@/components/back";
import { RefreshButton } from "@/components/refresh-button";
import { TopBar } from "@/components/top-bar";
import { StaffAlertsBanner } from "@/components/staff-alerts";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
    <NavMemory />
    <AppScroll />
    <div className="sz-shell">
    <TopBar />
    <div className="sz-scroll pb-28 md:pb-12 md:pl-64">
      <main className="max-w-3xl lg:max-w-5xl mx-auto px-5 md:px-8 pt-6 md:pt-10"><div className="hidden items-center md:flex print:hidden"><BackButton /><RefreshButton /></div><StaffAlertsBanner /><div className="sz-page">{children}</div></main>
    </div>
    <BottomNav kind="master" />
    </div>
    </>
  );
}
