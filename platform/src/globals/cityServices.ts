import type { GlobalConfig } from 'payload'
import { hasRole, userOf } from '../access/roles'
import { SERVICE_STATUSES } from '../lib/cityServices'
import { CODE_MATCH_OPTIONS } from '../lib/concernQuestions'

const dayOnly = { date: { pickerAppearance: 'dayOnly' as const, displayFormat: 'MMM d, yyyy' } }
const opts = (values: readonly string[]) => SERVICE_STATUSES.filter((s) => values.includes(s.value)).map((s) => ({ label: s.label, value: s.value }))
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

/**
 * Trash, alternate-side parking and school status for the 311 page. Holiday rules apply
 * automatically on their date; overrides (storms, emergencies) win over everything.
 * Nothing is shown publicly until "Show on the 311 page" is ticked.
 */
export const CityServices: GlobalConfig = {
  slug: 'city-services',
  label: '311 service status',
  admin: { group: 'Resident requests', description: 'Today\'s trash, alternate-side parking and school status on the 311 page.' },
  access: { read: () => true, update: ({ req }) => hasRole(userOf(req), 'administrator', 'publisher') },
  fields: [
    { name: 'published', type: 'checkbox', label: 'Show on the 311 page', defaultValue: false, admin: { position: 'sidebar', description: 'Leave off until the schedules below are confirmed with the departments.' } },
    { type: 'collapsible', label: 'Trash & recycling', fields: [
      { name: 'trashSchedule', type: 'array', labels: { singular: 'Area', plural: 'Collection schedule' }, fields: [
        { name: 'area', type: 'text', required: true, admin: { description: 'e.g. "North Ward" or "Route A".' } },
        { name: 'garbage', type: 'text', admin: { description: 'e.g. "Monday & Thursday".' } },
        { name: 'recycling', type: 'text' },
        { name: 'notes', type: 'text' },
      ] },
      { name: 'trashInfo', type: 'textarea', admin: { description: 'Shown under the schedule (set-out times, bulk pickup rules).' } },
    ] },
    { type: 'collapsible', label: 'Alternate-side parking (street sweeping)', fields: [
      { name: 'sweepingDays', type: 'select', hasMany: true, options: WEEKDAYS.map((d) => ({ label: d, value: d })), admin: { description: 'Days rules are normally in effect. Leave empty to show "follow posted signs".' } },
      { name: 'sweepingInfo', type: 'textarea' },
    ] },
    { type: 'collapsible', label: 'Schools', fields: [
      { type: 'row', fields: [
        { name: 'schoolYearStart', type: 'date', admin: { ...dayOnly, description: 'First day of school.' } },
        { name: 'schoolYearEnd', type: 'date', admin: { ...dayOnly, description: 'Last day of school.' } },
      ] },
      { name: 'schoolsInfo', type: 'textarea', admin: { description: 'e.g. where the district posts closings.' } },
    ] },
    { name: 'holidays', type: 'array', labels: { singular: 'Holiday', plural: 'Holiday rules' }, admin: { description: 'Applied automatically on the date.' }, fields: [
      { type: 'row', fields: [
        { name: 'date', type: 'date', required: true, admin: dayOnly },
        { name: 'name', type: 'text', required: true },
      ] },
      { type: 'row', fields: [
        { name: 'trash', type: 'select', defaultValue: 'delayed', options: opts(['on_schedule', 'delayed', 'no_collection']) },
        { name: 'sweeping', type: 'select', defaultValue: 'suspended', options: opts(['in_effect', 'suspended']) },
        { name: 'schools', type: 'select', defaultValue: 'closed', options: opts(['open', 'closed']) },
      ] },
    ] },
    { name: 'overrides', type: 'array', labels: { singular: 'Override', plural: 'Overrides (storms, emergencies)' }, admin: { description: 'Wins over holiday rules and regular schedules between its dates.' }, fields: [
      { type: 'row', fields: [
        { name: 'service', type: 'select', required: true, options: [{ label: 'Trash & recycling', value: 'trash' }, { label: 'Alternate-side parking', value: 'sweeping' }, { label: 'Schools', value: 'schools' }] },
        { name: 'status', type: 'select', required: true, options: SERVICE_STATUSES.map((s) => ({ label: s.label, value: s.value })) },
      ] },
      { type: 'row', fields: [
        { name: 'from', type: 'date', required: true, admin: dayOnly },
        { name: 'until', type: 'date', required: true, admin: dayOnly },
      ] },
      { name: 'message', type: 'text', admin: { description: 'e.g. "Snow emergency: collection resumes Thursday."' } },
    ] },
    { name: 'codeReferences', type: 'array', labels: { singular: 'Code reference', plural: 'Code references (311 reports)' },
      admin: { description: 'City code sections the report form suggests in the resident\'s email. A reference for a specific answer wins over one for the whole problem type. Enter citations exactly as published in the City code, with a link.' },
      fields: [
        { name: 'match', type: 'select', required: true, options: CODE_MATCH_OPTIONS, admin: { description: 'Problem type, or a specific answer to its first questions.' } },
        { name: 'citation', type: 'text', required: true, admin: { description: 'e.g. "Chapter …, Property Maintenance, § …" exactly as published.' } },
        { name: 'url', type: 'text', admin: { description: 'Link to the section in the published City code.' } },
      ] },
  ],
}
