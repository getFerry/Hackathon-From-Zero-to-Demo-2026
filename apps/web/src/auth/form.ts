/** Text value of a form field; empty for missing fields and file inputs. */
export function formText(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value : "";
}
