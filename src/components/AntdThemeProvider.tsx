'use client';

import { ConfigProvider, theme } from 'antd';

export function AntdThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConfigProvider
      theme={{
        algorithm: theme.darkAlgorithm,
        token: {
          colorPrimary: '#ffe055',
          colorBgBase: '#121214',
          colorBgContainer: '#1b1b1f',
          colorBgElevated: '#222228',
          colorBorder: '#2a2a32',
          colorBorderSecondary: '#2a2a32',
          colorText: '#f5f5f7',
          colorTextSecondary: '#9a9aa6',
          borderRadius: 12,
        },
        components: {
          Table: {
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
