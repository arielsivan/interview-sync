import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { Auth, getAuth, initializeAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyB77vyCN0d2OOz1IcVb8yXCDjI3WUVO3xU",
  authDomain: "interview-sync-cde64.firebaseapp.com",
  projectId: "interview-sync-cde64",
  storageBucket: "interview-sync-cde64.firebasestorage.app",
  messagingSenderId: "537215314163",
  appId: "1:537215314163:web:99d21e40e91afce86f2f86",
  measurementId: "G-EK8G5TYKFQ"
};


const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

function initAuth(): Auth {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const authRn = require('firebase/auth') as {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => unknown;
    };
    if (typeof authRn.getReactNativePersistence === 'function') {
      return initializeAuth(app, {
        persistence: authRn.getReactNativePersistence(AsyncStorage) as never,
      });
    }
  } catch {
    // fallback לגרסה/סביבה שבה initializeAuth כבר הופעל או שאינה תומכת ב-persistence הידני
  }
  return getAuth(app);
}

export const auth = initAuth();
export const db = getFirestore(app);