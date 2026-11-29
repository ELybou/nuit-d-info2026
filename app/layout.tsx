import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Le Mur — partage tes mots",
  description:
    "Laisse un message sur Le Mur et partage-le avec tous les visiteurs, en direct.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
