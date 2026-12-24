/** Invented values for the layout preview. Milestone 8 replaces them with real data. */
export const stats = [
  { label: "Pets & groups", value: "4", note: "1 group" },
  { label: "Upcoming vaccines", value: "2", note: "Next 14 days" },
  { label: "Next vet visit", value: "Jan 06", note: "10:30 AM" },
  { label: "This month", value: "$342.50", note: "12% below last month" },
];

export const pets = [
  { name: "Milo", detail: "Golden Retriever · 3 yrs", note: "28.4 kg", status: "Healthy", tone: "success", kind: "dog" },
  { name: "Luna", detail: "British Shorthair · 4 yrs", note: "4.6 kg", status: "Vaccine due", tone: "warning", kind: "cat" },
  { name: "Kiwi", detail: "Green-Cheeked Conure · 2 yrs", note: "72 g", status: "Healthy", tone: "success", kind: "bird" },
  { name: "Tetra Reef", detail: "Planted aquarium · 40 gal", note: "pH 7.0", status: "Group (12)", tone: "info", kind: "fish" },
] as const;

export const meals = [
  { title: "Milo: morning kibble", detail: "1.5 cups · logged by David", time: "07:30", done: true },
  { title: "Luna: wet food pouch", detail: "85 g · logged by Claire", time: "08:00", done: true },
  { title: "Milo: evening kibble", detail: "1.5 cups and a joint chew", time: "18:00", done: false },
];

export const reminders = [
  { title: "Milo's evening walk", detail: "45 min · assigned to David", due: "5:30 PM", tone: "primary" },
  { title: "Tetra Reef water change", detail: "Weekly habitat maintenance", due: "Due today", tone: "warning" },
] as const;
