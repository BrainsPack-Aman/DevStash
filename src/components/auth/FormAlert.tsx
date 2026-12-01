interface FormAlertProps {
  children: React.ReactNode;
}

// An error that applies to the whole form.
export default function FormAlert({ children }: FormAlertProps) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive short:py-1.5"
    >
      {children}
    </p>
  );
}
