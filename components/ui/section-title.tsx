export function SectionTitle({
  title,
  copy,
}: Readonly<{
  title: string;
  copy?: string;
}>) {
  return (
    <div className="section-row">
      <div className="page-stack">
        <h2 className="section-title">{title}</h2>
        {copy ? <p className="muted">{copy}</p> : null}
      </div>
    </div>
  );
}
