import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ValidationIssue } from '../../api/client';

export function FormAlert({
  type,
  message,
  details,
}: {
  type: 'error' | 'success';
  message: string;
  details?: ValidationIssue[];
}) {
  if (!message) return null;

  const isError = type === 'error';
  return (
    <div
      role="alert"
      className={`rounded-xl border px-3.5 py-2.5 text-sm ${
        isError
          ? 'border-rose-200 bg-rose-50/90 text-rose-800'
          : 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
      }`}
    >
      <div className="flex items-start gap-2">
        {isError ? (
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        )}
        <div>
          <p className="font-medium">{message}</p>
          {details && details.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-xs opacity-90">
              {details.map((d, idx) => (
                <li key={`${d.path}-${idx}`}>
                  {d.path ? `${d.path}: ` : ''}
                  {d.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
