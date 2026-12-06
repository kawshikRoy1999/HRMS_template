export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export function normalizeOptions(options: readonly (string | SelectOption)[]): SelectOption[] {
  return options.map(option => typeof option === 'string' ? { value: option, label: option } : option);
}

export function matchesOption(option: SelectOption, query: string): boolean {
  return option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}
