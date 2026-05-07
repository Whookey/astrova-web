import { Card } from "@/components/ui/card";

export default function CommunityLoading() {
  return (
    <div className="page-stack">
      <Card className="loading-card">
        <div className="loading-block loading-block--title" />
        <div className="loading-block loading-block--body" />
      </Card>
      <Card className="loading-card">
        <div className="loading-block loading-block--media" />
        <div className="loading-block loading-block--body" />
      </Card>
    </div>
  );
}
