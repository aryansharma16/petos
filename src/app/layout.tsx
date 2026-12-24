import type { Metadata, Viewport } from "next";
import { Instrument_Sans, Red_Hat_Text, Spline_Sans_Mono } from "next/font/google";
import { APPEARANCE_SCRIPT } from "@/theme/appearance";
import { AppearanceWatcher } from "@/theme/appearance-watcher";
import { presetsCss } from "@/theme/css";
import "./globals.css";

const instrumentSans = Instrument_Sans({ variable: "--font-instrument-sans", subsets: ["latin"] });
const redHatText = Red_Hat_Text({ variable: "--font-red-hat-text", subsets: ["latin"] });
const splineSansMono = Spline_Sans_Mono({ variable: "--font-spline-sans-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "PetOS", template: "%s — PetOS" },
  description: "Care, health and memories for every pet in your home.",
  appleWebApp: { capable: true, title: "PetOS" },
};

export const viewport: Viewport = { viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${redHatText.variable} ${splineSansMono.variable}`}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: presetsCss() }} />
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body className="font-sans text-body-md antialiased">
        <AppearanceWatcher />
        {children}
      </body>
    </html>
  );
}
