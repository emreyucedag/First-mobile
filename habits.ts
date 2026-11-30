export type Habit = {
  id: number;
  name: string;
  completedDates: string[];
};

export function dateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return [date.getFullYear(), month, day].join('-');
}

export function toggleCompletion(habit: Habit, day: string): Habit {
  const { completedDates } = habit;
  return {
    ...habit,
    completedDates: completedDates.includes(day)
      ? completedDates.filter((date) => date !== day)
      : [...completedDates, day],
  };
}
