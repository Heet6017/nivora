export function Loading({ label }: { label: string }) {
  return (
    <div className="loading" role="status">
      {label}
      <div className="loading__bar" />
    </div>
  );
}
