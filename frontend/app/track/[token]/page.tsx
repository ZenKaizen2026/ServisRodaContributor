import { TrackerPage } from "@/components/customer/TrackerPage";

interface TrackPageProps {
  params: Promise<{ token: string }>;
}

export default async function TrackTokenPage({ params }: TrackPageProps) {
  const { token } = await params;
  return <TrackerPage token={token} />;
}
