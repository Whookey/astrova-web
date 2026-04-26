import Link from "next/link";

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: Readonly<{
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "ghost" | "muted";
}>) {
  const className =
    variant === "ghost"
      ? "button--ghost"
      : variant === "muted"
        ? "button--muted"
        : "button";

  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
