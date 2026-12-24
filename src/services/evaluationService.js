import { auth } from "../config/firebase";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

export async function saveEvaluation(
  candidateId, evaluation, expectedVersion
) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("Please login again.");
  }

  const token = await user.getIdToken();

  const response = await fetch(
    `${API_URL}/api/candidates/${encodeURIComponent(candidateId)}/evaluate`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        ...evaluation,
        expectedVersion
      })
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error || "Unable to save assessment."
    );
  }

  return data;
}
