import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'ServisRoda — Queue & Service Transparency',
  description:
    'Backend & API Service untuk transparansi antrean dan persetujuan biaya servis bengkel motor.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
