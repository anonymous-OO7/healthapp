// src/services/coach/musicTracks.js
//
// Built-in workout music. Both loops were generated for this app, so there
// is no licence to worry about. To add more, drop an .mp3 into
// src/assets/sounds/ and add an entry here (royalty-free sources such as
// Pixabay Music allow commercial use – check each track's licence).

export const MUSIC_TRACKS = [
  {
    id: 'power_pulse',
    title: 'Power Pulse',
    subtitle: 'High-energy · 124 BPM',
    source: require('../../assets/sounds/music_power_pulse.mp3'),
    colors: ['#0066FF', '#7B2FF7'],
    icon: 'flash',
  },
  {
    id: 'steady_flow',
    title: 'Steady Flow',
    subtitle: 'Calm focus · 96 BPM',
    source: require('../../assets/sounds/music_steady_flow.mp3'),
    colors: ['#00B894', '#0984E3'],
    icon: 'leaf',
  },
];

export const getTrackById = id =>
  MUSIC_TRACKS.find(t => t.id === id) || MUSIC_TRACKS[0];

export const getTrackIndex = id =>
  Math.max(
    0,
    MUSIC_TRACKS.findIndex(t => t.id === id),
  );
