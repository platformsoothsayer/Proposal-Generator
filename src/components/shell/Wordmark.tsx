/**
 * Kalaam Telecom wordmark. Reads a logo from the brand folder when NEXT_PUBLIC_BRAND_LOGO is set,
 * otherwise renders a text wordmark in the primary token color. No Kalaam artwork is copied.
 */
export function Wordmark({ size = 20, inverted = false }: { size?: number; inverted?: boolean }) {
  const logo = process.env.NEXT_PUBLIC_BRAND_LOGO;
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={logo} alt="Kalaam Telecom" style={{ height: size }} />;
  }
  return (
    <span style={{ fontSize: size, color: inverted ? "#fff" : "var(--kt-primary)", fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1, whiteSpace: "nowrap" }} >
      Kalaam Telecom
    </span>
  );
}
