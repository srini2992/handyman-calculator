import { defaultInputs, sampleInputs, type Inputs } from './engine';

export interface Template { id: string; name: string; description: string; inputs: () => Inputs }
export const TEMPLATES: Template[] = [
  { id: 'basic', name: 'Basic finish', description: '1,000 sq ft, 1 full bath, open rec area, no media or bar', inputs: () => defaultInputs() },
  {
    id: 'theater', name: 'Theater + bath + bar', description: '1,350 sq ft sample from the spreadsheet: 15x20 media room, full bath, wet bar',
    inputs: () => sampleInputs(),
  },
];
