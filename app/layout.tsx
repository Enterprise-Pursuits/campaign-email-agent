import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Campaign Email Distribution Agent",
  description: "Political campaign lifecycle email engine — powered by Claude AI",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen flex flex-col">
          <nav
            className="border-b"
            style={{ background: "#03070f", borderColor: "#1a3a6e" }}
          >
            <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 rounded flex items-center justify-center font-black text-white text-sm"
                  style={{ background: "#c41e3a" }}
                >
                  C
                </div>
                <div>
                  <div className="font-bold text-white text-sm leading-tight">
                    Campaign Email Distribution Agent
                  </div>
                  <div className="text-xs" style={{ color: "#8ba3c7" }}>
                    Lifecycle Engine · Powered by Claude
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-6 text-sm">
                <Link
                  href="/"
                  className="hover:text-white transition-colors"
                  style={{ color: "#8ba3c7" }}
                >
                  Dashboard
                </Link>
                <Link
                  href="/supporters"
                  className="hover:text-white transition-colors"
                  style={{ color: "#8ba3c7" }}
                >
                  Supporters
                </Link>
                <Link
                  href="/generate"
                  className="hover:text-white transition-colors"
                  style={{ color: "#8ba3c7" }}
                >
                  Generate
                </Link>
                <Link
                  href="/queue"
                  className="hover:text-white transition-colors"
                  style={{ color: "#8ba3c7" }}
                >
                  Queue
                </Link>
              </div>
            </div>
          </nav>

          <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8">
            {children}
          </main>

          <footer
            className="border-t text-center py-4 text-xs"
            style={{ borderColor: "#1a3a6e", color: "#4a6a9a" }}
          >
            Campaign Email Distribution Agent · Portfolio Project · Built with Next.js + Claude API
          </footer>
        </div>
      </body>
    </html>
  );
}
