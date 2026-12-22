export function Spinner() {
  return <span aria-hidden="true" className="inline-block size-5 shrink-0 animate-spin rounded-full border-3 border-current border-r-transparent motion-reduce:animate-pulse" />;
}

// "Ana, Luis and Marco"
export function nameList(names: string[]) {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}
