import { getStats } from '@/server/queries';
import { StatsScreen } from '@/features/stats/StatsScreen';

export const metadata = { title: 'สถิติ · ลองดิ' };
export const dynamic = 'force-dynamic';

export default async function StatsPage() {
  return <StatsScreen stats={await getStats()} />;
}
