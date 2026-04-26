export function Card({
  children,
  className,
  ...props
}: Readonly<React.ComponentPropsWithoutRef<"section">>) {
  return (
    <section className={className ? `card ${className}` : "card"} {...props}>
      {children}
    </section>
  );
}
