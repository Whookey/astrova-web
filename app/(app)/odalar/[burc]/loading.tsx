import { Card } from "@/components/ui/card";

export default function RoomDetailLoading() {
  return (
    <div className="page-stack">
      <Card className="loading-card">
        <div className="loading-block loading-block--title" />
        <div className="loading-block loading-block--body" />
      </Card>
      <Card className="loading-card">
        <div className="loading-block loading-block--avatar" />
        <div className="loading-block loading-block--body" />
        <div className="loading-block loading-block--body short" />
      </Card>
    </div>
  );
}
