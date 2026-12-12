import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export default function classNames(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
