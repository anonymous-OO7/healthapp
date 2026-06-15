import React, { createContext, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [userToken, setUserToken] = useState(null);
  const [userProfile, setUserProfile] = useState(null);

  // Save fake token (called after onboarding completes)
  const login = async () => {
    try {
      setIsLoading(true);
      await AsyncStorage.setItem('userToken', 'fake_onboarding_token');
      setUserToken('fake_onboarding_token');
    } catch (e) {
      console.log('Login error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  // Save user profile data from onboarding
  const saveUserProfile = async profileData => {
    try {
      const jsonValue = JSON.stringify(profileData);
      await AsyncStorage.setItem('userProfile', jsonValue);
      setUserProfile(profileData);
      console.log('Profile saved:', profileData);
    } catch (e) {
      console.log('Save profile error:', e);
    }
  };

  // Update only some fields (merge with existing)
  const updateUserProfile = async newData => {
    try {
      const existing = userProfile || {};
      const merged = { ...existing, ...newData };
      await AsyncStorage.setItem('userProfile', JSON.stringify(merged));
      setUserProfile(merged);
    } catch (e) {
      console.log('Update profile error:', e);
    }
  };

  const logout = async () => {
    try {
      setIsLoading(true);
      await AsyncStorage.removeItem('userToken');
      await AsyncStorage.removeItem('userProfile');
      setUserToken(null);
      setUserProfile(null);
    } catch (e) {
      console.log('Logout error:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const isLoggedIn = async () => {
    try {
      console.log('Checking if logged in...');
      const token = await AsyncStorage.getItem('userToken');
      const profileJson = await AsyncStorage.getItem('userProfile');

      setUserToken(token);
      if (profileJson) {
        setUserProfile(JSON.parse(profileJson));
      }

      console.log('User token:', token);
      console.log('User profile:', profileJson);
    } catch (e) {
      console.log('Error checking login:', e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    isLoggedIn();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        login,
        logout,
        isLoading,
        userToken,
        userProfile,
        saveUserProfile,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
