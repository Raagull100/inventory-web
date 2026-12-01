'use client';

import { ConfigProvider, theme as antdTheme } from 'antd';
import { useTheme } from '@/context/ThemeContext';

interface AntdThemeProviderProps {
  readonly children: React.ReactNode;
}

export function AntdThemeProvider({ children }: Readonly<AntdThemeProviderProps>) {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  return (
    <ConfigProvider
      theme={{
        algorithm: isLight ? antdTheme.defaultAlgorithm : antdTheme.darkAlgorithm,
        token: isLight
          ? {
              colorPrimary: '#141416',
              colorBgBase: '#f4f5f7',
              colorBgContainer: '#ffffff',
              colorBgElevated: '#ffffff',
              colorBorder: '#dfe2e8',
              colorBorderSecondary: '#dfe2e8',
              colorText: '#141416',
              colorTextSecondary: '#5c5f6a',
              colorLink: '#0969da',
              colorLinkHover: '#0550ae',
              borderRadius: 12,
            }
          : {
              colorPrimary: '#ffe055',
              colorBgBase: '#121214',
              colorBgContainer: '#1b1b1f',
              colorBgElevated: '#222228',
              colorBorder: '#2a2a32',
              colorBorderSecondary: '#2a2a32',
              colorText: '#f5f5f7',
              colorTextSecondary: '#9a9aa6',
              colorLink: '#60a5fa',
              colorLinkHover: '#ffe055',
              borderRadius: 12,
            },
        components: {
          Table: isLight
            ? {
                headerBg: '#f4f5f7',
                headerColor: '#5c5f6a',
                rowHoverBg: '#f0f2f5',
                borderColor: '#dfe2e8',
                headerSplitColor: '#dfe2e8',
              }
            : {
                headerBg: '#18181b',
                headerColor: '#9a9aa6',
                rowHoverBg: '#222228',
                borderColor: '#2a2a32',
                headerSplitColor: '#2a2a32',
              },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
