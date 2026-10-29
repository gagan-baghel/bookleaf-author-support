import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

// Poppins comes from the Indian Type Foundry: friendly, geometric, and at home in an Indian publisher's app.
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin", "devanagari"], weight: ["300", "400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: "BookLeaf Author Support",
  description: "Author support and communication portal for BookLeaf Publishing",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${poppins.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
