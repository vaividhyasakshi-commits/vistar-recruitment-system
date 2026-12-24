export function getResumeHighlights(candidate) {
  const text = candidate.resumeText ||
    (candidate.resumeSummary || "")
      .split("Extracted resume text (preview):")[1] || "";

  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .filter(line => !/^(--\s*)?\d+\s*(\/|of)\s*\d+(\s*--)?$/i.test(line));

  const highlights = [];

  function add(label, value, description = "") {
    if (!value) return;

    highlights.push({
      label,
      value: value.slice(0, 180),
      description: description.slice(0, 150)
    });
  }

  function section(pattern) {
    const index = lines.findIndex(line => pattern.test(line));
    if (index < 0) return [];

    const result = [];

    for (let i = index + 1; i < lines.length; i++) {
      if (/^(EDUCATION|QUALIFICATIONS?|PROFESSIONAL EXPERIENCE|WORK EXPERIENCE|EMPLOYMENT HISTORY|TECHNICAL EXPERTISE|SKILLS|PROJECT HIGHLIGHTS|CERTIFICATIONS?|ACHIEVEMENTS?|REFERENCES|PERSONAL DETAILS|PROFESSIONAL PROFILE|CAREER OBJECTIVE)\b/i.test(lines[i])) {
        break;
      }

      result.push(lines[i]);

      if (result.length >= 15) break;
    }

    return result;
  }

  const education = section(
    /^(EDUCATION|ACADEMIC BACKGROUND|ACADEMIC QUALIFICATIONS|QUALIFICATIONS?)\b/i
  );

  const degree = education.find(line =>
    /\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?Ed|M\.?\s?Ed|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?A|M\.?\s?A|MBA|BBA|BCA|MCA|Ph\.?D|Bachelor|Master|Diploma|B\.?Com|M\.?Com)\b/i.test(line)
  );

  const institution = education.find(line =>
    /\b(university|college|institute)\b/i.test(line)
  );

  add(
    "Education & Qualification",
    degree || education[0],
    institution && institution !== degree ? institution : ""
  );

  const experience = section(
    /^(PROFESSIONAL EXPERIENCE|WORK EXPERIENCE|TEACHING EXPERIENCE|EMPLOYMENT HISTORY|CAREER HISTORY|EXPERIENCE)\s*:?$/i
  );

  const experienceLines = experience
    .filter(line => !/^(previously|internship)\s*:/i.test(line))
    .slice(0, 3);

  add(
    "Professional Experience",
    experienceLines.slice(0, 2).join(" | "),
    experienceLines[2] || ""
  );

  const previous = lines.find(line =>
    /^(previously|internship)\s*:/i.test(line)
  );

  add(
    "Previous Experience",
    previous?.replace(/^(previously|internship)\s*:\s*/i, "")
  );

  const skillSection = section(
    /^(TECHNICAL EXPERTISE|TECHNICAL SKILLS|CORE SKILLS|KEY SKILLS|SKILLS|COMPETENCIES)\s*:?$/i
  );

  const skillItems = skillSection
    .filter(line => !/^[A-Z &/]+$/.test(line))
    .join(", ")
    .split(/[,;•]/)
    .map(item => item.trim())
    .filter(item => item.length > 1 && item.length <= 55);

  const skills = [...new Set(skillItems)].slice(0, 8);

  add("Core Skills", skills.join(", "));

  const projects = section(
    /^(PROJECT HIGHLIGHTS|PROJECTS|SELECTED WORK|ACHIEVEMENTS|CERTIFICATIONS|AWARDS)\b/i
  );

  add(
    "Projects & Achievements",
    projects[0]
  );

  return highlights.slice(0, 5);
}
