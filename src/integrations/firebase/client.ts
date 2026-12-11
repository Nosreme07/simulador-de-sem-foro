import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const config = {
  "apiKey": "AIzaSyDNMFqPPQ7h5E-lwyiRi-3NGfaqaIid4cs",
  "appId": "1:724635226731:web:75380677654044ea7d172e",
  "messagingSenderId": "724635226731",
  "projectId": "simulador-ae376",
  "authDomain": "simulador-ae376.firebaseapp.com",
  "storageBucket": "simulador-ae376.firebasestorage.app",
  "measurementId": "G-EEHCL610TP"
};

export function firebaseClient() {
  const app = getApps().find(a => a.name === "simulador") ?? initializeApp(config, "simulador");
  return { auth: getAuth(app), db: getFirestore(app) };
}
