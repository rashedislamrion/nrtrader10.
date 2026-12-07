import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-hind-siliguri",
});

const siteOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: "nrtrader10 — অন্ধভাবে নয়, লজিক দিয়ে ট্রেড শিখুন",
  description:
    "অন্ধভাবে কপি না করে শিখুন এবং নিজে ট্রেড করে দীর্ঘমেয়াদী প্রফিটেবল ট্রেডার হন। প্রতিদিন ফ্রি সিগন্যাল ও চার্ট অ্যানালাইসিস আপডেট পেতে যুক্ত থাকুন।",
  openGraph: {
    title: "nrtrader10 — অন্ধভাবে নয়, লজিক দিয়ে ট্রেড শিখুন",
    description:
      "অন্ধভাবে কপি না করে শিখুন এবং নিজে ট্রেড করে দীর্ঘমেয়াদী প্রফিটেবল ট্রেডার হন। প্রতিদিন ফ্রি সিগন্যাল ও চার্ট অ্যানালাইসিস আপডেট পেতে যুক্ত থাকুন।",
    images: ["/banner.jpg"],
  },
  twitter: {
    card: "summary_large_image",
    title: "nrtrader10 — অন্ধভাবে নয়, লজিক দিয়ে ট্রেড শিখুন",
    description:
      "অন্ধভাবে কপি না করে শিখুন এবং নিজে ট্রেড করে দীর্ঘমেয়াদী প্রফিটেবল ট্রেডার হন।",
    images: ["/banner.jpg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#07090E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${hindSiliguri.variable} overflow-x-clip bg-[#07090E]`}
    >
      <body className="min-h-screen overflow-x-clip bg-[#07090E] font-sans text-white antialiased selection:bg-amber-500/30 selection:text-amber-200">
        {children}
      </body>
    </html>
  );
}
