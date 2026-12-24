import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCZRw_qckMRSeUUQeLg9QngzsFADWo8Cik",
  authDomain: "vistar-recruitment-web.firebaseapp.com",
  projectId: "vistar-recruitment-web",
  storageBucket: "vistar-recruitment-web.firebasestorage.app",
  messagingSenderId: "194200889266",
  appId: "1:194200889266:web:19a73cdfd5ffc33cad66ab",
  measurementId: "G-90CBTQ9GT3"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;
