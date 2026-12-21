export const pluralize = (n: number, singular: string, pluralForm: string) => (n === 1 ? singular : pluralForm);

export const plural = (n: number, singular: string, pluralForm: string) => `${n} ${pluralize(n, singular, pluralForm)}`;
