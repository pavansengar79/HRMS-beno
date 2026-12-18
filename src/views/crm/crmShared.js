// src/views/crm/crmShared.js
//
// Small helpers shared by the CRM screens (seller profile, Doc Library).

import Chip from '@mui/material/Chip'

export const CONTACT_ROLES = ['Authorised Signatory', 'Tender Coordinator', 'Technical Contact', 'Accounts Contact']
export const VISIBILITY = ['Private', 'Team', 'Organisation']
export const EDIT_ACCESS = ['Owner only', 'Owner & Collaborators', 'All users']

// Profile form, in the order of the requirement workbook.
// type: text | textarea | date | amount | select:<RefList> | multi:<RefList>
export const PROFILE_SECTIONS = [
  {
    title: '1. Corporate identity',
    fields: [
      { key: 'legal_name', label: 'Legal name of bidder', type: 'text', required: true, md: 8 },
      { key: 'constitution', label: 'Constitution', type: 'select:Constitution' },
      { key: 'date_of_incorporation', label: 'Date of incorporation', type: 'date' },
      { key: 'cin', label: 'CIN / LLPIN', type: 'text', check: 'cin' },
      { key: 'official_email', label: 'Official email', type: 'text', check: 'email' },
      { key: 'website', label: 'Website', type: 'text' },
      { key: 'udyam_no', label: 'Udyam no.', type: 'text', check: 'udyam' },
      { key: 'msme_category', label: 'MSME category', type: 'select:MSME_Category' },
      { key: 'startup_recognition', label: 'Startup recognition (DPIIT)', type: 'text' },
      { key: 'registered_address', label: 'Registered office address', type: 'textarea', md: 6 },
      { key: 'branch_address', label: 'Corporate / branch office address', type: 'textarea', md: 6 },
      { key: 'nature_of_business', label: 'Nature of business', type: 'textarea', md: 12 }
    ]
  },
  {
    title: '2. Statutory & tax registrations',
    fields: [
      { key: 'pan', label: 'PAN (company)', type: 'text', check: 'pan' },
      { key: 'gstin', label: 'GSTIN', type: 'text', check: 'gstin' },
      { key: 'epf_code', label: 'EPF registration code', type: 'text' },
      { key: 'esic_code', label: 'ESIC registration code', type: 'text' },
      { key: 'labour_licence_no', label: 'Labour licence (CLRA) no.', type: 'text' },
      { key: 'shops_licence_no', label: 'Shops & establishment no.', type: 'text' },
      { key: 'iso_certifications', label: 'ISO certifications', type: 'multi:ISO_Standard', md: 8 },
      { key: 'gem_seller_id', label: 'GeM seller ID', type: 'text' }
    ]
  },
  {
    title: '3. Financial capability (INR)',
    fields: [
      { key: 'net_worth_inr', label: 'Net worth (latest FY)', type: 'amount' },
      { key: 'solvency_certificate_value_inr', label: 'Bank solvency certificate value', type: 'amount' },
      { key: 'emd_mode', label: 'EMD / bid-security mode', type: 'select:EMD_Mode' },
      { key: 'bank_name', label: 'Bank name', type: 'text' },
      { key: 'bank_account_no', label: 'Account no.', type: 'text' },
      { key: 'bank_ifsc', label: 'IFSC', type: 'text', check: 'ifsc' }
    ]
  }
]

export const PROFILE_FIELD_LABELS = Object.fromEntries(
  PROFILE_SECTIONS.flatMap(s => s.fields.map(f => [f.key, f.label]))
)

// Same format checks as the server, so mistakes show next to the field.
const CHECKS = {
  gstin: v => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v) || 'GSTIN looks wrong (15 characters, e.g. 09AAACB1234C1Z5)',
  pan: v => /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v) || 'PAN looks wrong (e.g. AAACB1234C)',
  ifsc: v => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v) || 'IFSC looks wrong (e.g. SBIN0001234)',
  cin: v => /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(v) || /^[A-Z]{3}-[0-9]{4}$/.test(v) || 'CIN / LLPIN looks wrong',
  udyam: v => /^UDYAM-[A-Z]{2}-[0-9]{2}-[0-9]{7}$/.test(v) || 'Udyam no. looks wrong (e.g. UDYAM-UP-29-0012345)',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || 'Email looks wrong'
}

export const checkField = (check, value) => {
  if (!check || value === null || value === undefined || String(value).trim() === '') return ''
  const v = check === 'email' ? String(value).trim() : String(value).toUpperCase().replace(/\s+/g, '')
  const r = CHECKS[check](v)

  return r === true ? '' : r
}

// "2026-12-31T00:00:00.000Z" → "2026-12-31" for <input type="date">
export const toDateInput = v => (v ? String(v).slice(0, 10) : '')

export const fmtDate = v =>
  v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'

export const fmtINR = v => {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  if (!Number.isFinite(n)) return String(v)
  if (n >= 1e7) return `₹${(n / 1e7).toLocaleString('en-IN', { maximumFractionDigits: 2 })} Cr`
  if (n >= 1e5) return `₹${(n / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 2 })} L`

  return `₹${n.toLocaleString('en-IN')}`
}

// Financial year that contains today, e.g. "2026-27".
export const currentFY = () => {
  const d = new Date()
  const start = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1

  return `${start}-${String(start + 1).slice(-2)}`
}

const VALIDITY_COLOR = {
  'Expired': 'error',
  'Expiring ≤30 days': 'warning',
  'Valid': 'success',
  'No expiry set': 'default',
  'Missing': 'error',
  'Expiring': 'warning',
  'Available': 'success'
}

export const StatusChip = ({ status, days }) => {
  let label = status
  if (status === 'Expiring ≤30 days' && days !== null && days !== undefined) label = days === 0 ? 'Expires today' : `${days} day${days === 1 ? '' : 's'} left`
  if (status === 'Expired' && days !== null && days !== undefined) label = `Expired ${-days} day${days === -1 ? '' : 's'} ago`

  return <Chip size='small' color={VALIDITY_COLOR[status] || 'default'} variant={status === 'No expiry set' ? 'outlined' : 'filled'} label={label} />
}

// Upload a file to CRM storage; returns the file object the server expects.
export const uploadCrmFile = async (axiosRequest, file) => {
  const form = new FormData()
  form.append('file', file)
  const res = await axiosRequest.post('/api/v1/crm/files', form, { headers: { 'Content-Type': 'multipart/form-data' } })
  const d = res?.data || {}

  return {
    url: d.url,
    public_id: d.public_id,
    resource_type: d.resource_type,
    bytes: d.size ?? file.size,
    original_name: d.original_name || file.name,
    mimetype: d.mime_type || file.type
  }
}