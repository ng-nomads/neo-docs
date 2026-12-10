/**
 * The built-in accent presets. This is the one place that lists them.
 * `seed` makes the tokens (seed-tokens.cjs). A preset with `light` and `dark` maps uses them as they are.
 */
const PRESETS = [
  {
    id: 'azure',
    label: 'Azure',
    seed: '#005cbb',
    light: {
      '--primary': '#005cbb',
      '--primary-hover': '#004a99',
      '--on-primary': '#ffffff',
      '--primary-weak': 'rgba(0, 92, 187, 0.08)',
      '--primary-weak-2': 'rgba(0, 92, 187, 0.14)',
      '--tok-key': '#00468f',
    },
    dark: {
      '--primary': '#a8c7ff',
      '--primary-hover': '#c6dafe',
      '--on-primary': '#00315f',
      '--primary-weak': 'rgba(168, 199, 255, 0.10)',
      '--primary-weak-2': 'rgba(168, 199, 255, 0.18)',
      '--tok-key': '#a8c7ff',
    },
  },
  { id: 'teal', label: 'Teal', seed: '#0f766e' },
  { id: 'violet', label: 'Violet', seed: '#6d4aff' },
  { id: 'graphite', label: 'Graphite', seed: '#475467' },
];

const DEFAULT_PRESET = 'azure';

module.exports = { PRESETS, DEFAULT_PRESET };
