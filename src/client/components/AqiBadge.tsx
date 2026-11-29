import type { Category } from '../../shared/aqi';

export function AqiBadge({ category, aqi }: { category: Category; aqi: number }) {
  return (
    <span className={`badge cat-${category.key}`}>
      <span>{category.label}</span>
      <span className="num">AQI {aqi}</span>
    </span>
  );
}
