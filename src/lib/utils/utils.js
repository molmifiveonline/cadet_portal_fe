import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function getPageNumbers(currentPage, lastPage) {
  const pages = [1];
  if (lastPage <= 1) return pages;

  for (let page = Math.max(2, currentPage - 1); page <= Math.min(lastPage - 1, currentPage + 1); page++) {
    pages.push(page);
  }
  pages.push(lastPage);

  const displayed = [1];
  for (let index = 1; index < pages.length; index++) {
    const previous = pages[index - 1];
    const page = pages[index];
    if (page - previous === 2) displayed.push(previous + 1);
    if (page - previous > 2) displayed.push('...');
    displayed.push(page);
  }
  return displayed;
}
