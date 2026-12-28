import toast from "react-hot-toast";
import { auth } from "../config/firebase";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

export async function openResume(candidate) {
  const popup = window.open("about:blank", "_blank");

  if (!popup) {
    toast.error("Please allow popups to view the resume.");
    return;
  }

  popup.opener = null;

  try {
    const user = auth.currentUser;

    if (!user) throw new Error("Please login again.");

    const token = await user.getIdToken();

    const response = await fetch(
      `${API_URL}/api/walkin/candidates/${encodeURIComponent(candidate.id)}/resume`,
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Resume unavailable.");
    }

    popup.location.replace(data.url);

  } catch (error) {
    popup.close();
    toast.error(error.message);
  }
}


