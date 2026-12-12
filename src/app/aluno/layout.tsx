import { BottomNav } from "@/components/nav";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="pb-24 md:pb-8 md:pl-56">
      <div className="max-w-xl mx-auto px-5 pt-[calc(env(safe-area-inset-top)+1.5rem)]">{children}</div>
      <BottomNav kind="aluno" />
    </div>
  );
}
