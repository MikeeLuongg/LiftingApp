import { EmptyState, Screen } from '../../ui/components';

export default function HistoryScreen() {
  return (
    <Screen>
      <EmptyState title="History" body="Your logged workouts will appear here." />
    </Screen>
  );
}
