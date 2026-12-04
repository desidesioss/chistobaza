export function labelOf(list, value) {
  const found = list.find((item) => item.value === value || item.slug === value);
  return found ? found.label || found.name : "";
}