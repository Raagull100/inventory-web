import type { Metadata } from 'next';
import { AntdThemeProvider } from '@/components/AntdThemeProvider';
import { AuthProvider } from '@/context/AuthContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Inventory Control — Operations Console',
  description: 'Product, inventory ledger, and sales operations dashboard',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-canvas text-text-primary">
        <AntdThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </AntdThemeProvider>
      </body>
    </html>
  );
}
