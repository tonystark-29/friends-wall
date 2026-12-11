import './globals.css';

export const metadata = {
  title: 'Friends Crazy Wall',
  description: 'Drop crazy photos and messages with friends before they vanish.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased bg-zinc-950 text-white">{children}</body>
    </html>
  );
}
