import "./globals.css";

export const metadata = { title: "GraphSmart", description: "Interactive math graphs and physics simulations" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="text-slate-100 antialiased">{children}</body>
    </html>
  );
}
