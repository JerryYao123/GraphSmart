import "./globals.css";

export const metadata = { title: "GraphSmart", description: "Graphing, physics and data tools" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
