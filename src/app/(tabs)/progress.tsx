import { EmptyState, Screen } from '../../ui/components';

export default function ProgressScreen() {
  return (
    <Screen>
      <EmptyState title="Progress" body="Charts of your estimated maxes, weekly volume and personal records will appear here once you start logging workouts." />
    </Screen>
  );
}
