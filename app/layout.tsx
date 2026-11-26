import type { Metadata } from "next";
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-ext-400.css";
import "@fontsource/noto-sans/latin-600.css";
import "@fontsource/noto-sans/latin-ext-600.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/noto-sans/latin-ext-700.css";
import "@fontsource/noto-sans/latin-800.css";
import "@fontsource/noto-sans/latin-ext-800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Procjena rizika – banke",
  description: "Upitnik v11 i zaključak stanja bezbjednosti po kriterijumima K-1 do K-10",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sr-Latn-ME">
      <body>{children}</body>
    </html>
  );
}
