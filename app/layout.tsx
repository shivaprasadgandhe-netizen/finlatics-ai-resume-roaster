import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Providers from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Finlatics AI Resume Roaster",
  description: "Enterprise-grade AI Resume Analysis with Document RAG",
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://finlatics.com",
    siteName: "Finlatics AI Resume Roaster",
  },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);

  return (
    <html lang="en" className="scroll-smooth">
      <body className="bg-brand-dark text-gray-100 antialiased">
        <Providers session={session}>{children}</Providers>
      </body>
    </html>
  );
}
