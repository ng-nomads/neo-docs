// @ts-check
/* Start values and content for the components that have a faithful mock. */

export const PRESETS = {
  'nn-text-input': {
    values: { label: 'Full name', placeholder: 'e.g. Ada Lovelace', startIcon: 'person', endIcon: 'cancel', help: 'Use the name on your badge.', required: true, max: 40 },
    content: '<nn-error>Enter your full name</nn-error>',
    typed: 'Ada Lovelace',
  },
  'nn-button': { values: { name: 'Save changes', icon: 'check', variant: 'filled', hasBadge: true, badgeData: 3 }, content: '' },
};

/** Live state inside the mocks: id -> { value, baseline, focus, helpOpen, editing }. */
export const mockState = {};
