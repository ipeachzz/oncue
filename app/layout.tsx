import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ฟิวแทน · หาคนแทน & รับงานแทน ทีมโปรดักชันและนักดนตรี',
  description: 'แพลตฟอร์มจ้างงานและหางานทีมงานสายโปรดักชัน อีเวนต์ Sound EN, Lighting, Sound Cue, AV Cue',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className="dark">
      <body className="min-h-screen bg-[#0A0A0A] text-white antialiased selection:bg-[#FACC15] selection:text-black">
        {children}
      </body>
    </html>
  );
}