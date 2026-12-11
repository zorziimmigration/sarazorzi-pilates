import { BottomNav } from "@/components/nav";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh pb-24 md:pb-10 md:pl-60">
      <div className="mx-auto w-full max-w-5xl px-5 pt-7 sm:px-8 sm:pt-10">{children}</div>
      <BottomNav kind="master" />
    </div>
  );
}
