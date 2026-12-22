export const deck = {
  position: 'Card {pos} of {total}: {title}',
  hiddenLabel: '{title}, hidden',
  skippedLabel: '{title}, skipped: not enough data',
  moved: '{title} moved to position {pos} of {total}.',
  movedUnshown: '{title} moved. It is not shown, so the story order is unchanged.',
  hiddenNote: "{title} is hidden. It won't be in the story or Share all.",
  shownNote: '{title} is shown again.',
} as const;
