import React from 'react';
import { AlertCircle, CheckCircle2, XCircle } from 'lucide-react';

const styles = {
  fits: [CheckCircle2, 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200'],
  check: [AlertCircle, 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'],
  no: [XCircle, 'bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-200']
};

export default function FitLabel({ fit }) {
  const [Icon, color] = styles[fit.status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-bold ${color}`}>
      <Icon size={15} aria-hidden="true" />{fit.label}
    </span>
  );
}
