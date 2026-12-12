import { twMerge } from "tailwind-merge";
import clsx, { type ClassValue } from "clsx";

function classNames(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default classNames;
