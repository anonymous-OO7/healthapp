import React from 'react';
import Svg, { Path } from 'react-native-svg';

// Cooking pot – used for the "Cook" tab
const POT_BODY = 'M4.5 10.5h15V16a4 4 0 0 1-4 4h-7a4 4 0 0 1-4-4z';
const DETAILS = 'M2.5 11.5h2M19.5 11.5h2M6.5 7.5h11M12 4.5v3';

const WorkoutIconSvg = ({
  size = 24,
  color,
  fill,
  focused = false,
  strokeWidth = 1.8,
  ...props
}) => {
  const c = color || fill || '#8E8E93';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
      <Path
        d={POT_BODY}
        fill={focused ? c : 'none'}
        stroke={c}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <Path
        d={DETAILS}
        stroke={c}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
    </Svg>
  );
};

export default WorkoutIconSvg;
