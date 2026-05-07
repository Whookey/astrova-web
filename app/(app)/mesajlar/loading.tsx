export default function MessagesLoading() {
  return (
    <div className="dm-layout">
      <aside className="card loading-card">
        <div className="loading-block loading-block--title" />
        <div className="loading-block loading-block--body" />
        <div className="loading-block loading-block--body" />
      </aside>
      <section className="card loading-card">
        <div className="loading-block loading-block--title" />
        <div className="loading-block loading-block--body" />
        <div className="loading-block loading-block--body short" />
      </section>
    </div>
  );
}
