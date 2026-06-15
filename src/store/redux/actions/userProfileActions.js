import {
  SET_GENDER,
  SET_USER_GOAL,
  SET_USER_MOTIVATION,
  SET_USER_FOCUS_AREA,
  SET_USER_PUSHUP_LEVEL,
  SET_USER_AGE,
  SET_USER_HEIGHT,
  SET_USER_WEIGHT,
  SET_USER_NAME,
  UPDATE_USER_PROFILE,
  SET_ONBOARDING_COMPLETE,
  RESET_USER_PROFILE,
} from './types';

export const setGender = gender => ({
  type: SET_GENDER,
  payload: gender,
});

export const setUserGoal = goal => ({
  type: SET_USER_GOAL,
  payload: goal,
});

export const setUserMotivation = motivation => ({
  type: SET_USER_MOTIVATION,
  payload: motivation,
});

export const setUserFocusArea = focusArea => ({
  type: SET_USER_FOCUS_AREA,
  payload: focusArea,
});

export const setUserPushupLevel = level => ({
  type: SET_USER_PUSHUP_LEVEL,
  payload: level,
});

export const setUserAge = age => ({
  type: SET_USER_AGE,
  payload: age,
});

export const setUserHeight = height => ({
  type: SET_USER_HEIGHT,
  payload: height,
});

export const setUserWeight = weight => ({
  type: SET_USER_WEIGHT,
  payload: weight,
});

export const setUserName = name => ({
  type: SET_USER_NAME,
  payload: name,
});

// Bulk update — pass an object with multiple fields
export const updateUserProfile = profileData => ({
  type: UPDATE_USER_PROFILE,
  payload: profileData,
});

export const setOnboardingComplete = () => ({
  type: SET_ONBOARDING_COMPLETE,
});

export const resetUserProfile = () => ({
  type: RESET_USER_PROFILE,
});
