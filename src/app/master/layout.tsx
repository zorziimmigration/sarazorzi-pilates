import { BottomNav } from "@/components/nav";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-24 md:pb-8 md:pl-56">
      <div className="max-w-3xl mx-auto px-5 pt-6">{children}</div>
      <BottomNav kind="master" />
    </div>
  );
}
