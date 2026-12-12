import React from 'react';
import Svg, { Path } from 'react-native-svg';

// Shopping bag – used for the "Shop" tab
const BAG = 'M5.5 8h13l-.85 11.1a2 2 0 0 1-2 1.9h-7.3a2 2 0 0 1-2-1.9z';
const HANDLE = 'M9 8V6.5a3 3 0 0 1 6 0V8';
const HANDLE_ON_FILL = 'M9.5 11.5v.5M14.5 11.5v.5';

const CartIcon = ({
  size = 24,
  color,
  fill,
  focused = false,
  strokeWidth = 1.8,
  holeColor = '#FFFFFF',
  ...props
}) => {
  const c = color || fill || '#8E8E93';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" {...props}>
      <Path
        d={BAG}
        fill={focused ? c : 'none'}
        stroke={c}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <Path
        d={HANDLE}
        stroke={c}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />
      {focused && (
        <Path
          d={HANDLE_ON_FILL}
          stroke={holeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
      )}
    </Svg>
  );
};

export default CartIcon;
