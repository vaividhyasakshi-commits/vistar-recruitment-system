export const assessmentConfig = {
  round1: {
    title: "Preliminary Screening",
    maxScore: 40,
    criteria: [
      ["Communication Clarity", 5],
      ["Professional Conduct", 5],
      ["Relevant Background", 5],
      ["Motivation & School Readiness", 5],
      ["Interpersonal Skills", 5],
      ["Adaptability & Learning Mindset", 5],
      ["Professional Presence", 5],
      ["Role Understanding", 5]
    ],
    nextRound: "round2"
  },

  round2: {
    title: "HOD Subject Assessment",
    maxScore: 40,
    criteria: [
      ["Subject Knowledge", 10],
      ["Conceptual Clarity", 10],
      ["Teaching Methodology", 10],
      ["Curriculum Understanding", 10]
    ],
    nextRound: "round3"
  },

  round3: {
    title: "Principal Interaction",
    maxScore: 40,
    criteria: [
      ["Communication Skills", 10],
      ["Educational Philosophy", 10],
      ["Professional Competence", 10],
      ["Institutional Alignment", 10]
    ],
    nextRound: "round4"
  },

  round4: {
    title: "Classroom Demo",
    maxScore: 50,
    observers: ["HOD", "Principal"],
    criteria: [
      ["Lesson Planning", 10],
      ["Subject Delivery", 10],
      ["Classroom Management", 10],
      ["Student Engagement", 10],
      ["Teaching Resources & Assessment", 10]
    ],
    nextRound: "round5"
  },

  round5: {
    title: "HR Assessment",
    maxScore: 15,
    criteria: [
      ["Professional Suitability", 5],
      ["Availability & Commitment", 5],
      ["HR Discussion", 5]
    ],
    nextRound: null
  }
};
