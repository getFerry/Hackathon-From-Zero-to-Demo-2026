export const ERP_LABEL = { business_central: "Business Central" } as const;

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** A calendar day (yyyy-mm-dd) without a time zone shift. */
export const formatDay = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(y!, m! - 1, d));
};
