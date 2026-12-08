/**
 * 311-style concern categories (shared by the form, the collection and routing; no server imports).
 * `departments` lists department slugs in order of preference; the first one in the directory receives the report.
 */
export const CONCERN_CATEGORIES = [
  { value: 'pothole', label: 'Pothole or road surface', departments: ['public-works'] },
  { value: 'streetlight', label: 'Streetlight out', departments: ['public-works'] },
  { value: 'trash', label: 'Missed trash or recycling', departments: ['public-works'] },
  { value: 'dumping', label: 'Illegal dumping or bulk items left out', departments: ['public-works'] },
  { value: 'sidewalk', label: 'Sidewalk', departments: ['public-works'] },
  { value: 'tree', label: 'Street tree', departments: ['public-works'] },
  { value: 'property', label: 'Property maintenance (overgrown lot, neglected building)', departments: ['code-enforcement-division'] },
  { value: 'construction', label: 'Construction without a permit', departments: ['building-construction-division'] },
  { value: 'health', label: 'Rodents, sanitation or food safety', departments: ['health-division-of-community-services'] },
  { value: 'animal', label: 'Stray or loose animal', departments: ['animal-control', 'health-division-of-community-services'] },
  { value: 'vehicle', label: 'Abandoned vehicle or parking problem', departments: ['police'] },
  { value: 'noise', label: 'Noise (non-emergency)', departments: ['police'] },
  { value: 'other', label: 'Something else', departments: ['mayors-office', 'administration'] },
] as const
export type ConcernCategory = (typeof CONCERN_CATEGORIES)[number]['value']

export const WARDS = ['north', 'south', 'east', 'west'] as const
export type Ward = (typeof WARDS)[number]
export const isWard = (w: unknown): w is Ward => WARDS.includes(w as Ward)
export const wardName = (w: Ward) => `${w[0].toUpperCase()}${w.slice(1)} Ward`

export const REQUEST_STATUSES = [
  { value: 'received', label: 'Received', open: true },
  { value: 'routed', label: 'Sent to department', open: true },
  { value: 'in_progress', label: 'In progress', open: true },
  { value: 'resolved', label: 'Resolved', open: false },
  { value: 'closed', label: 'Closed', open: false },
] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]['value']
export const OPEN_STATUSES: RequestStatus[] = REQUEST_STATUSES.filter((s) => s.open).map((s) => s.value)
export const statusLabel = (s: string) => REQUEST_STATUSES.find((x) => x.value === s)?.label ?? s
export const categoryLabel = (c: string) => CONCERN_CATEGORIES.find((x) => x.value === c)?.label ?? c
