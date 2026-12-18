import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import NotificationViewport from "@/components/notifications/NotificationViewport";
import "./globals.css";

export const metadata: Metadata = {
  title: "Qwerty",
  description: "A coding teacher you can talk to",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full mt-auto flex flex-col">{children}<NotificationViewport /></body>
    </html>
  );
}
