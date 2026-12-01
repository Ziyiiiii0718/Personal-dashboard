import type { Metadata } from "next";
import { Sidebar } from "./components/Sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Personal Dashboard",
  description: "Your personal dashboard",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className="flex min-h-screen flex-col font-sans antialiased md:flex-row"
      >
        <a href="#main-content" className="planner-skip">Skip to content</a>
        <Sidebar />
        <main id="main-content" tabIndex={-1} className="min-w-0 flex-1">
          {children}
        </main>
      </body>
    </html>
  );
}
