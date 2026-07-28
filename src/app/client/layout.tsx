import type { Viewport } from "next";

export const viewport: Viewport = {
  viewportFit: "cover",
};

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh min-h-screen bg-white text-slate-900 antialiased">
      {children}
    </div>
  );
}
