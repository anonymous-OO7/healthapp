// src/assets/animations/exercises/index.js

const exerciseVideos = {
  ex_101: {
    man: require('./man/jumping-jack.mp4'),
    woman: require('./woman/jumping-jack.mp4'),
  },
  ex_104: {
    man: require('./man/plank.mp4'),
    woman: require('./woman/plank.mp4'),
  },
  ex_202: {
    man: require('./man/mountain-climbers.mp4'),
    woman: require('./woman/mountain-climbers.mp4'),
  },
  ex_203: {
    man: require('./man/crunches.mp4'),
    woman: require('./woman/crunches.mp4'),
  },
  ex_204: {
    man: require('./man/heeltouches.mp4'),
    woman: require('./woman/heeltouches.mp4'),
  },
  ex_205: {
    woman: require('./woman/legraises.mp4'),
  },
  // ex_206, ex_207 — no video yet, they'll use the GIF automatically
};

export default exerciseVideos;
