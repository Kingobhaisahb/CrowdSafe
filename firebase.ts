// firebase.ts
import { initializeApp } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyAaqD5kQH0MXPlQrEoP9AuwY8YaMBk5mxM",
  authDomain: "crowdsafe-b8bcb.firebaseapp.com",
  databaseURL: "https://crowdsafe-b8bcb-default-rtdb.firebaseio.com",
  projectId: "crowdsafe-b8bcb",
  storageBucket: "crowdsafe-b8bcb.appspot.com",
  messagingSenderId: "XXXX",
  appId: "XXXX",
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);