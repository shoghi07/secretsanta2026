import "./globals.css";

export const metadata = {
  title: "Operation North Pole · Tcules Secret Santa 2026",
  description: "Your mission, should you choose to accept it.",
};

export const viewport = {
  themeColor: "#8fb1c3",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-sky="day">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,700;9..144,900&family=Inter:wght@400;500;600&family=Caveat:wght@500;700&family=Special+Elite&display=swap"
        />
        <link
          rel="icon"
          href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🎁</text></svg>"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
