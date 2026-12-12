import React, { useContext } from 'react';
import FastImage from 'react-native-fast-image';
import Video from 'react-native-video';
import { FitnessItems } from '../../context/Context';
import { getExerciseMedia } from '../../utils/exerciseHelper';

const ExerciseMedia = ({
  exercise,
  style,
  resizeMode = 'cover',
  paused = false,
}) => {
  const { gender = 'man' } = useContext(FitnessItems);
  const media = getExerciseMedia(exercise, gender);

  if (media.type === 'video') {
    return (
      <Video
        source={media.source}
        style={style}
        resizeMode={resizeMode}
        repeat
        muted
        paused={paused}
        playInBackground={false}
        disableFocus
      />
    );
  }

  return (
    <FastImage style={style} source={media.source} resizeMode={resizeMode} />
  );
};

export default ExerciseMedia;
