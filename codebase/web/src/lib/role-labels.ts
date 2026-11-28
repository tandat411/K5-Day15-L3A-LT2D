// Vietnamese display names for role keys (safe to import from client and server code).
export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  staff: "Staff",
  lecturer: "Coach", // key stays "lecturer"; the program calls them coaches
  mentor: "Mentor",
  lab_coach: "Lab coach",
  student: "Sinh viên",
  guest: "Khách",
};

export const roleLabel = (key: string) => ROLE_LABEL[key] ?? key;

// What the assigned people are called on each event type (calendar boxes, event detail page).
// Assignees are set by admin: event form / workshop form "Người phụ trách", or CSV `assignee_emails`.
export const PEOPLE_LABEL: Record<string, string> = {
  class: "Coach",
  teaching: "Giảng viên",
  mentor_duty: "Mentor",
  workshop: "Mentor",
  office_hour: "Phụ trách",
  preclass: "Lab coach",
};
export const peopleLabel = (eventType: string) => PEOPLE_LABEL[eventType] ?? "Phụ trách";
