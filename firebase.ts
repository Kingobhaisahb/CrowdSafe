// firebase.ts
import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

import { FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN } from '@env';

const firebaseConfig = {
  apiKey: FIREBASE_API_KEY,
  authDomain: FIREBASE_AUTH_DOMAIN,
};
