export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      className="workspace relative flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full"
    >
      {children}
    </main>
  );
}
