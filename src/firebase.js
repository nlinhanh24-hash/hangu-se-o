import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyDqB8aYNqtoaMndq_saL6c4-v5i_nWwOPs",
  authDomain: "hangu-se-o.firebaseapp.com",
  projectId: "hangu-se-o",
  storageBucket: "hangu-se-o.firebasestorage.app",
  messagingSenderId: "261787312148",
  appId: "1:261787312148:web:200bb6cc7e3ea4baf98701",
  measurementId: "G-JH0FNTTC0B"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

export const ensureAuth = () => {
  return new Promise((resolve) => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        unsub();
        resolve(user);
      } else {
        try {
          const cred = await signInAnonymously(auth);
          unsub();
          resolve(cred.user);
        } catch (err) {
          console.warn('Anonymous auth fallback to local mode:', err);
          unsub();
          resolve(null);
        }
      }
    });
  });
};

export const loginWithGoogle = async () => {
  try {
    const res = await signInWithPopup(auth, googleProvider);
    return res.user;
  } catch (err) {
    console.error('Google sign-in error:', err);
    throw err;
  }
};

export const logoutUser = async () => {
  await signOut(auth);
  await signInAnonymously(auth);
};

export const subscribeProfile = (profileId, callback) => {
  const ref = doc(db, 'hangu_se_o_profiles', profileId);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        callback(snap.data(), true);
      } else {
        callback(null, true);
      }
    },
    (err) => {
      console.warn('Firestore sync error (using localStorage):', err);
      callback(null, false);
    }
  );
};

export const saveProfileCloud = async (profileId, data) => {
  try {
    const ref = doc(db, 'hangu_se_o_profiles', profileId);
    await setDoc(ref, { ...data, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (err) {
    console.warn('Cloud save failed, saved locally:', err);
    return false;
  }
};
