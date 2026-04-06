import {initializeApp} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyCo7hX2iPhY0HcIzFmQXUyMe5O4AHS575I",
  authDomain: "app-01-488817.firebaseapp.com",
  projectId: "app-01-488817",
  storageBucket: "app-01-488817.firebasestorage.app",
  messagingSenderId: "348555315681",
  appId: "1:348555315681:web:8285cca752a1fffb5e2aa0",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

export async function waitForAuth() {
  await auth.authStateReady();
  return auth.currentUser;
}

export async function getIdToken() {
  if (!auth.currentUser) return null;
  return auth.currentUser.getIdToken();
}

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signInWithEmail(email, password) {
  await signInWithEmailAndPassword(auth, email, password);
}

export async function signUpWithEmail(email, password, displayName) {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  if (displayName) await updateProfile(credential.user, {displayName});
}

export async function signOutUser() {
  await signOut(auth);
}
