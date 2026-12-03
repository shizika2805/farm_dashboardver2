export const shortDate = (value: Date | string) => new Date(typeof value === "string" ? value + "T12:00:00" : value).toLocaleDateString("en-US", { month: "short", day: "numeric" });
