import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { firebaseConfig } from "./firebase-config.js?v=20261211a";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const observeAuthState = (onUser, onError) => onAuthStateChanged(auth, onUser, onError);
export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signOutCurrentUser = () => signOut(auth);
