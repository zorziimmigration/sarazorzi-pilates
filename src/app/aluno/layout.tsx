import { BottomNav } from "@/components/nav";
import { AppScroll } from "@/components/app-scroll";
import { BackButton, NavMemory } from "@/components/back";
import { RefreshButton } from "@/components/refresh-button";
import { TopBar } from "@/components/top-bar";
import { StudentBannerBar } from "@/components/student-banner";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
    <NavMemory />
    <AppScroll />
    <div className="sz-shell">
    <TopBar />
    <div className="sz-scroll pb-28 md:pb-12 md:pl-64">
      <main className="max-w-xl lg:max-w-2xl mx-auto px-5 md:px-8 pt-6 md:pt-10"><div className="hidden items-center md:flex print:hidden"><BackButton /><RefreshButton /></div><StudentBannerBar /><div className="sz-page">{children}</div></main>
    </div>
    <BottomNav kind="aluno" />
    </div>
    </>
  );
}
