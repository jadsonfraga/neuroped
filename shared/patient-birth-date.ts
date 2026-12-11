// Use one calendar day in the clinic's timezone in both the form and LIVE API.
const clinicDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Recife", year: "numeric", month: "2-digit", day: "2-digit",
});

export function patientBirthDateMax(now = new Date()): string {
  const parts = clinicDay.formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}
