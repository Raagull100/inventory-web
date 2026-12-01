import type { Metadata } from 'next';
import { AntdThemeProvider } from '@/components/AntdThemeProvider';
import { AuthProvider } from '@/context/AuthContext';
import { ProductCreateResetProvider } from '@/context/ProductCreateResetContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { ToastProvider } from '@/context/ToastContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'Inventory Control — Operations Console',
  description: 'Product, inventory ledger, and sales operations dashboard',
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('inventory_theme');document.documentElement.dataset.theme=t==='light'?'light':'dark';}catch(e){document.documentElement.dataset.theme='dark';}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-canvas text-text-primary">
        <ThemeProvider>
          <ProductCreateResetProvider>
            <AntdThemeProvider>
              <ToastProvider>
                <AuthProvider>{children}</AuthProvider>
              </ToastProvider>
            </AntdThemeProvider>
          </ProductCreateResetProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
