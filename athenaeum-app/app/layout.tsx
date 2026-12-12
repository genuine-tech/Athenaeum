import type { Metadata } from "next";
import "./globals.css";
import TopNavbar from "@/components/ui/TopNavbar";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";

export const metadata: Metadata = {
  title: "Athenaeum — Centralized Academic Resource Management",
  description: "Find course materials, study with cited answers, and manage campus activities in Athenaeum.",
  keywords: ["academic resources", "AI", "study", "notes", "question papers", "semantic search", "RAG"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <AuthProvider>
            <TopNavbar />
            {children}
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
