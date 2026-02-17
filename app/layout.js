export const metadata = {
  title: "Farmshare Bug Dashboard",
  description: "Bug tracking dashboard for Farmshare",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#0a0e1a" }}>{children}</body>
    </html>
  );
}
