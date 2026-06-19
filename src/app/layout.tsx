import type {Metadata} from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "DE-7 Kicktipp Übersicht",
    description: "Aktueller Tippstand der Gruppe DE-7",
};

export default function RootLayout({children}: { children: React.ReactNode }) {
    return (
        <html lang="de">
        <body className="bg-gray-50 text-gray-900 antialiased">{children}</body>
        </html>
    );
}
