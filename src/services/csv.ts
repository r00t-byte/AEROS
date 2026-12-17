import Papa from 'papaparse';

export function parseCsv<T>(input: string, config?: Papa.ParseConfig<T>) {
  return Papa.parse<T>(input, {
    header: true,
    skipEmptyLines: true,
    ...config,
  });
}