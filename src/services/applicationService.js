const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

export async function submitApplication(form, resume, consent) {
  const body = new FormData();

  Object.entries(form).forEach(([key, value]) => {
    body.append(key, value);
  });

  body.append("resume", resume);
  body.append("consent", String(consent));

  const response = await fetch(`${API_URL}/api/walkin/apply`, {
    method: "POST",
    body
  });

  const data = await response.json().catch(() => ({}));
  if ([502,503,504].includes(response.status) && !data.error) throw new Error("The recruitment server is starting or busy. Please wait a minute and try again.");

  if (!response.ok) {
    throw new Error(data.error || "Application submission failed.");
  }

  return data;
}

