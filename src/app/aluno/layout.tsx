import { BottomNav } from "@/components/nav";
import { BackButton, NavMemory } from "@/components/back";
import { TopBar } from "@/components/top-bar";
import { StudentBannerBar } from "@/components/student-banner";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
    <NavMemory />
    <TopBar />
    <div className="pb-28 md:pb-12 md:pl-64">
      <main className="max-w-xl lg:max-w-2xl mx-auto px-5 md:px-8 pt-6 md:pt-10"><BackButton /><StudentBannerBar /><div className="sz-page">{children}</div></main>
      <BottomNav kind="aluno" />
    </div>
    </>
  );
}
