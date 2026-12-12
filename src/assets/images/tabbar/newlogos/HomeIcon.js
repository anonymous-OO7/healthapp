import React from 'react';
import Svg, { Path } from 'react-native-svg';

const HOUSE =
  'M3.5 10.2 12 3.5l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.6H9.2v5.6H5A1.5 1.5 0 0 1 3.5 19z';

const HomeIcon = ({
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
        d={HOUSE}
        fill={focused ? c : 'none'}
        stroke={c}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default HomeIcon;
