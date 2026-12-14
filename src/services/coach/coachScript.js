// src/services/coach/coachScript.js
//
// Everything the voice coach says, in one place, so wording is easy to tune
// (or translate later).

const isTimed = exercise => exercise?.type === 'time';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "20 push-ups" or "plank for 30 seconds" */
export const describeExercise = exercise => {
  if (!exercise) return '';
  const name = String(exercise.name || '').toLowerCase();
  return isTimed(exercise)
    ? `${name} for ${plural(exercise.value, 'second')}`
    : `${exercise.value} ${name}`;
};

export const CoachLines = {
  getReady: (exercise, isFirst) =>
    `${isFirst ? "Let's begin. " : ''}Get ready. ${
      isFirst ? 'First exercise' : 'Next'
    }: ${describeExercise(exercise)}.`,

  start: exercise =>
    isTimed(exercise)
      ? `Go! ${describeExercise(exercise)}.`
      : `Go! Do ${describeExercise(exercise)}. Tap done when you finish.`,

  halfway: () => 'Halfway there. Keep going!',
  lastSeconds: () => 'Last few seconds, push!',
  count: n => String(n),
  paused: () => 'Paused.',
  resumed: () => "Let's continue.",

  rest: (seconds, nextExercise, nextNumber, total) =>
    `Good job. Take a rest for ${plural(seconds, 'second')}. ` +
    `Next, exercise ${nextNumber} of ${total}: ${describeExercise(
      nextExercise,
    )}.`,

  restTenLeft: nextExercise =>
    `10 seconds left. Get ready for ${String(
      nextExercise?.name || '',
    ).toLowerCase()}.`,

  restExtended: seconds => `${plural(seconds, 'second')} added.`,

  complete: (exerciseCount, calories) =>
    `Workout complete! Great job. You finished ${plural(
      exerciseCount,
      'exercise',
    )} and burned about ${Math.round(calories)} calories.`,
};
