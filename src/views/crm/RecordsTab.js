// src/views/crm/RecordsTab.js
//
// Catalogue, Customers and Contracts tabs of a seller profile.
// One list screen + add/edit dialog, configured per kind.

import { useCallback, useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import { RecordFields, toForm, fieldErrors, changedValues } from './RecordFields'
import { HistoryCard } from './AccessHistory'
import { fmtDate, fmtINR } from './crmShared'

const STATUS_OPTIONS = [{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]

export const CONTRACT_STATUS_COLOR = { Running: 'info', Completed: 'success', Upcoming: 'default', Terminated: 'error', 'On Hold': 'warning' }

const RecordStatus = ({ r }) =>
  r.record_status === 'Archived' ? <Chip size='small' color='error' variant='outlined' label='Archived' />
    : r.record_status === 'Inactive' ? <Chip size='small' variant='outlined' label='Inactive' /> : null

const Sub = ({ children }) => <Typography variant='caption' color='text.secondary' display='block'>{children}</Typography>

// ── Config per kind ─────────────────────────────────────────
export const KIND_CONFIG = {
  catalogue: {
    title: 'Catalogue',
    subtitle: 'Products and services you offer',
    one: 'catalogue item',
    codeField: 'item_code',
    nameField: 'item_name',
    perm: 'crm.catalogue',
    fields: () => [
      { key: 'item_type', label: 'Item type', type: 'select:Item_Type', required: true },
      { key: 'category', label: 'Category', type: 'select:Project_Category', required: true },
      { key: 'sub_category', label: 'Sub-category', type: 'text', help: 'e.g. Unskilled, Mobile app' },
      { key: 'item_name', label: 'Item name', type: 'text', required: true, md: 8 },
      { key: 'sac_hsn_code', label: 'SAC / HSN code', type: 'sac' },
      { key: 'unit_of_measure', label: 'Unit', type: 'select:Unit_of_Measure' },
      { key: 'base_rate_inr', label: 'Base rate (INR)', type: 'amount' },
      { key: 'gst_rate', label: 'GST rate', type: 'select:GST_Rate' },
      { key: 'record_status', label: 'Status', type: 'ref', options: STATUS_OPTIONS, required: true, default: 'Active' },
      { key: 'description', label: 'Description', type: 'textarea', md: 12 },
      { key: 'tender_keywords', label: 'Tender keywords', type: 'keywords', md: 12, help: 'Words that appear in tenders for this item, e.g. housekeeping, sweeper' },
      { key: 'remarks', label: 'Remarks', type: 'text', md: 12 }
    ],
    filters: [{ key: 'category', label: 'Category', list: 'Project_Category' }],
    columns: [
      { label: 'Item', render: r => <><Typography variant='body2' sx={{ fontWeight: 500 }}>{r.item_name}</Typography><Sub>{r.item_code}{r.sub_category ? ` · ${r.sub_category}` : ''}</Sub></> },
      { label: 'Type / category', render: r => <><Typography variant='body2'>{r.category}</Typography><Sub>{r.item_type}</Sub></> },
      { label: 'Rate', render: r => <><Typography variant='body2'>{fmtINR(r.base_rate_inr)}</Typography><Sub>{[r.unit_of_measure, r.gst_rate && `GST ${r.gst_rate}`].filter(Boolean).join(' · ')}</Sub></> },
      { label: 'Executed', render: r => <><Typography variant='body2'>{r.contracts_executed} contract(s)</Typography><Sub>{r.total_value_executed_inr ? fmtINR(r.total_value_executed_inr) : '—'}</Sub></> }
    ]
  },
  customers: {
    title: 'Customers',
    subtitle: 'Clients who gave you work',
    one: 'customer',
    codeField: 'customer_code',
    nameField: 'customer_name',
    perm: 'crm.customers',
    fields: () => [
      { key: 'customer_name', label: 'Customer name', type: 'text', required: true, md: 8 },
      { key: 'customer_type', label: 'Customer type', type: 'select:Customer_Type' },
      { key: 'sector', label: 'Sector', type: 'select:Client_Sector' },
      { key: 'industry', label: 'Industry', type: 'text' },
      { key: 'state', label: 'State', type: 'select:State_UT' },
      { key: 'contact_person', label: 'Contact person', type: 'text' },
      { key: 'contact_phone', label: 'Phone', type: 'phone' },
      { key: 'contact_email', label: 'Email', type: 'text', check: 'email' },
      { key: 'gstin', label: 'GSTIN', type: 'text', check: 'gstin' },
      { key: 'record_status', label: 'Status', type: 'ref', options: STATUS_OPTIONS, required: true, default: 'Active' },
      { key: 'address', label: 'Address', type: 'textarea', md: 12 },
      { key: 'remarks', label: 'Remarks', type: 'text', md: 12 }
    ],
    filters: [{ key: 'customer_type', label: 'Type', list: 'Customer_Type' }],
    columns: [
      { label: 'Customer', render: r => <><Typography variant='body2' sx={{ fontWeight: 500 }}>{r.customer_name}</Typography><Sub>{[r.customer_code, r.customer_type].filter(Boolean).join(' · ')}</Sub></> },
      { label: 'State', render: r => r.state || '—' },
      { label: 'Contact', render: r => <><Typography variant='body2'>{r.contact_person || '—'}</Typography><Sub>{[r.contact_phone, r.contact_email].filter(Boolean).join(' · ')}</Sub></> },
      { label: 'Contracts', render: r => <><Typography variant='body2'>{r.total_contracts}{r.running_contracts ? ` (${r.running_contracts} running)` : ''}</Typography><Sub>{r.total_contract_value_inr ? fmtINR(r.total_contract_value_inr) : '—'}</Sub></> }
    ]
  },
  contracts: {
    title: 'Contracts',
    subtitle: 'Work orders — the experience you show in tenders',
    one: 'contract',
    codeField: 'contract_code',
    nameField: null,
    perm: 'crm.contracts',
    fields: ({ customers = [], items = [] }) => [
      { key: 'customer_id', label: 'Customer', type: 'ref', required: true, md: 6, options: customers.filter(c => c.record_status !== 'Archived').map(c => ({ value: c._id, label: `${c.customer_name} (${c.customer_code})` })) },
      { key: 'catalogue_item_id', label: 'Catalogue item', type: 'ref', md: 6, options: items.filter(i => i.record_status !== 'Archived').map(i => ({ value: i._id, label: `${i.item_name} (${i.item_code})` })) },
      { key: 'project_category', label: 'Project category', type: 'select:Project_Category', required: true },
      { key: 'status', label: 'Status', type: 'select:Contract_Status', required: true },
      { key: 'work_order_no', label: 'Work order no.', type: 'text' },
      { key: 'start_date', label: 'Start date', type: 'date', required: true },
      { key: 'end_date', label: 'End date', type: 'date', after: 'start_date', afterLabel: 'the start date' },
      { key: 'year', label: 'Year', type: 'int', help: 'Leave empty to use the start year' },
      { key: 'contract_value_inr', label: 'Contract value (INR)', type: 'amount' },
      { key: 'delivered_value_inr', label: 'Delivered value (INR)', type: 'amount' },
      { key: 'delivery_scope_persons', label: 'Team size (persons)', type: 'int' },
      { key: 'location', label: 'Location', type: 'text', md: 8 },
      { key: 'record_status', label: 'Record status', type: 'ref', options: STATUS_OPTIONS, required: true, default: 'Active' },
      { key: 'work_specifications', label: 'Scope of work', type: 'textarea', md: 12 },
      { key: 'remarks', label: 'Remarks', type: 'text', md: 12 }
    ],
    filters: [
      { key: 'status', label: 'Status', list: 'Contract_Status' },
      { key: 'category', label: 'Category', list: 'Project_Category' }
    ],
    columns: [
      { label: 'Contract', render: r => <><Typography variant='body2' sx={{ fontWeight: 500 }}>{r.contract_code}{r.work_order_no ? ` · ${r.work_order_no}` : ''}</Typography><Sub>{r.project_category}{r.item_name ? ` · ${r.item_name}` : ''}</Sub></> },
      { label: 'Customer', render: r => r.customer_name || '—' },
      { label: 'Period', render: r => <><Typography variant='body2' sx={{ whiteSpace: 'nowrap' }}>{fmtDate(r.start_date)} – {r.end_date ? fmtDate(r.end_date) : 'ongoing'}</Typography><Sub>{r.duration_months ? `${r.duration_months} months` : ''}</Sub></> },
      { label: 'Value', render: r => <><Typography variant='body2'>{fmtINR(r.contract_value_inr)}</Typography><Sub>{r.delivered_value_inr ? `Delivered ${fmtINR(r.delivered_value_inr)}` : ''}</Sub></> },
      { label: 'Status', render: r => <Chip size='small' color={CONTRACT_STATUS_COLOR[r.status] || 'default'} label={r.status} /> }
    ]
  }
}

// ── Add / edit dialog ───────────────────────────────────────
export const RecordDialog = ({ kind, open, profileId, record, lists, refs, onClose, onSaved }) => {
  const cfg = KIND_CONFIG[kind]
  const fields = useMemo(() => cfg.fields(refs || {}), [cfg, refs])
  const creating = !record?._id
  const initial = useMemo(() => toForm(fields, record || {}), [fields, record])
  const [values, setValues] = useState(initial)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setValues(initial)
      setReason('')
    }
  }, [open, initial])

  const errors = fieldErrors(fields, values)
  const changed = changedValues(fields, values, initial, creating)
  const hasErrors = Object.values(errors).some(Boolean)

  const save = async () => {
    setSaving(true)
    try {
      const body = { ...changed }
      if (reason.trim()) body.change_reason = reason.trim()
      const res = creating
        ? await axiosRequest.post(`/api/v1/crm/profiles/${profileId}/${kind}`, body)
        : await axiosRequest.put(`/api/v1/crm/${kind}/${record._id}`, body)
      toast.success(res?.message || 'Saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth='md' fullWidth>
      <DialogTitle>{creating ? `Add ${cfg.one}` : `Edit ${record[cfg.codeField]}`}</DialogTitle>
      <DialogContent>
        <Box sx={{ pt: 2 }}>
          <RecordFields fields={fields} values={values} errors={errors} lists={lists} onChange={(k, v) => setValues(s => ({ ...s, [k]: v }))} />
          {!creating && (
            <TextField fullWidth size='small' sx={{ mt: 3 }} label='Reason for change (optional)' value={reason} onChange={e => setReason(e.target.value)} />
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button color='secondary' onClick={onClose} disabled={saving}>Cancel</Button>
        <Button
          variant='contained'
          onClick={save}
          disabled={saving || hasErrors || (!creating && !Object.keys(changed).length)}
          startIcon={saving ? <CircularProgress size={16} color='inherit' /> : null}
        >
          {creating ? 'Add' : 'Save'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// ── List tab ────────────────────────────────────────────────
const RecordsTab = ({ kind, profile, lists = {}, can, readOnly, onChanged, onOpen, extraActions, reloadKey }) => {
  const cfg = KIND_CONFIG[kind]
  const [rows, setRows] = useState(null)
  const [refs, setRefs] = useState({ customers: [], items: [] })
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState({})
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState(null)
  const [archiving, setArchiving] = useState(null)
  const [historyOf, setHistoryOf] = useState(null)

  const canCreate = can(`${cfg.perm}.create`) && !readOnly
  const canUpdate = can(`${cfg.perm}.update`) && !readOnly

  const load = useCallback(async () => {
    try {
      const params = { ...filters, q: q.trim() || undefined, include_archived: showArchived ? 'true' : undefined }
      const res = await axiosRequest.get(`/api/v1/crm/profiles/${profile._id}/${kind}`, { params })
      setRows(res?.data || [])
    } catch (err) {
      setRows([])
    }
  }, [profile._id, kind, filters, q, showArchived])

  useEffect(() => {
    const t = setTimeout(load, 300)

    return () => clearTimeout(t)
  }, [load, reloadKey])

  // Contracts need customers and catalogue items for the dropdowns
  const loadRefs = useCallback(async () => {
    if (kind !== 'contracts') return
    const [cu, it] = await Promise.all([
      axiosRequest.get(`/api/v1/crm/profiles/${profile._id}/customers`).catch(() => ({ data: [] })),
      axiosRequest.get(`/api/v1/crm/profiles/${profile._id}/catalogue`).catch(() => ({ data: [] }))
    ])
    setRefs({ customers: cu?.data || [], items: it?.data || [] })
  }, [kind, profile._id])

  useEffect(() => { loadRefs() }, [loadRefs, reloadKey])

  const afterSave = () => {
    setEditing(null)
    load()
    onChanged?.()
  }

  const doArchive = async () => {
    const r = archiving
    setArchiving(null)
    try {
      const res = await axiosRequest.patch(`/api/v1/crm/${kind}/${r._id}/archive`, { archived: r.record_status !== 'Archived' })
      toast.success(res?.message || 'Done')
      load()
      onChanged?.()
    } catch (err) {
      // shown by the global error handler
    }
  }

  const label = r => (cfg.nameField ? r[cfg.nameField] : r[cfg.codeField])
  const noCustomers = kind === 'contracts' && refs.customers.length === 0

  return (
    <Card>
      <CardContent sx={{ display: 'flex', gap: 3, alignItems: 'center', flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 220 }}>
          <Typography variant='h6'>{cfg.title}</Typography>
          <Typography variant='body2' color='text.secondary'>{cfg.subtitle}</Typography>
        </Box>
        <TextField
          size='small'
          placeholder='Search'
          value={q}
          onChange={e => setQ(e.target.value)}
          InputProps={{ startAdornment: <InputAdornment position='start'><Icon icon='tabler:search' fontSize='1.1rem' /></InputAdornment> }}
          sx={{ width: 200 }}
        />
        {cfg.filters.map(f => (
          <TextField
            key={f.key}
            select
            size='small'
            label={f.label}
            value={filters[f.key] || ''}
            onChange={e => setFilters(s => ({ ...s, [f.key]: e.target.value || undefined }))}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value=''><em>All</em></MenuItem>
            {(lists[f.list] || []).map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
          </TextField>
        ))}
        <FormControlLabel control={<Switch size='small' checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />} label='Show archived' />
        {extraActions}
        {canCreate && (
          <Tooltip title={noCustomers ? 'Add a customer first' : ''}>
            <span>
              <Button variant='contained' startIcon={<Icon icon='tabler:plus' />} disabled={noCustomers} onClick={() => setEditing({})}>
                Add {cfg.one}
              </Button>
            </span>
          </Tooltip>
        )}
      </CardContent>

      {rows === null ? (
        <CardContent sx={{ textAlign: 'center' }}><CircularProgress /></CardContent>
      ) : rows.length === 0 ? (
        <CardContent>
          <Alert severity='info'>
            {q || Object.values(filters).some(Boolean) ? 'Nothing matches the search.' : noCustomers ? 'Add a customer first, then add its contracts — or read a work order with AI.' : `No ${cfg.one}s yet.`}
          </Alert>
        </CardContent>
      ) : (
        <Box sx={{ overflowX: 'auto' }}>
          <Table size='small'>
            <TableHead>
              <TableRow>
                {cfg.columns.map(c => <TableCell key={c.label}>{c.label}</TableCell>)}
                <TableCell align='right'>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map(r => (
                <TableRow
                  key={r._id}
                  hover
                  sx={{ cursor: onOpen ? 'pointer' : 'default', ...(r.record_status === 'Archived' ? { opacity: 0.55 } : {}) }}
                  onClick={() => onOpen?.(r)}
                >
                  {cfg.columns.map((c, i) => (
                    <TableCell key={c.label}>
                      {c.render(r)}
                      {i === 0 && <RecordStatus r={r} />}
                    </TableCell>
                  ))}
                  <TableCell align='right' sx={{ whiteSpace: 'nowrap' }} onClick={e => e.stopPropagation()}>
                    {canUpdate && r.record_status !== 'Archived' && (
                      <Tooltip title='Edit'>
                        <IconButton size='small' aria-label={`Edit ${r[cfg.codeField]}`} onClick={() => setEditing(r)}>
                          <Icon icon='tabler:pencil' fontSize='1.1rem' />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title='History'>
                      <IconButton size='small' aria-label={`History ${r[cfg.codeField]}`} onClick={() => setHistoryOf(r)}>
                        <Icon icon='tabler:history' fontSize='1.1rem' />
                      </IconButton>
                    </Tooltip>
                    {canUpdate && (
                      <Tooltip title={r.record_status === 'Archived' ? 'Restore' : 'Archive'}>
                        <IconButton size='small' aria-label={`${r.record_status === 'Archived' ? 'Restore' : 'Archive'} ${r[cfg.codeField]}`} onClick={() => setArchiving(r)}>
                          <Icon icon={r.record_status === 'Archived' ? 'tabler:arrow-back-up' : 'tabler:archive'} fontSize='1.1rem' />
                        </IconButton>
                      </Tooltip>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      <RecordDialog
        kind={kind}
        open={Boolean(editing)}
        profileId={profile._id}
        record={editing}
        lists={lists}
        refs={refs}
        onClose={() => setEditing(null)}
        onSaved={afterSave}
      />

      <Dialog open={Boolean(archiving)} onClose={() => setArchiving(null)}>
        <DialogTitle>{archiving?.record_status === 'Archived' ? `Restore ${archiving?.[cfg.codeField]}?` : `Archive ${archiving?.[cfg.codeField]}?`}</DialogTitle>
        <DialogContent>
          <Typography>
            {archiving?.record_status === 'Archived'
              ? `${archiving && label(archiving)} will be back in the list.`
              : `${archiving && label(archiving)} will be hidden from lists and counts. Nothing is deleted — you can restore it later.`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setArchiving(null)}>Cancel</Button>
          <Button variant='contained' color={archiving?.record_status === 'Archived' ? 'primary' : 'error'} onClick={doArchive}>
            {archiving?.record_status === 'Archived' ? 'Restore' : 'Archive'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(historyOf)} onClose={() => setHistoryOf(null)} maxWidth='lg' fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          History · {historyOf?.[cfg.codeField]}
          <IconButton aria-label='Close' onClick={() => setHistoryOf(null)}><Icon icon='tabler:x' /></IconButton>
        </DialogTitle>
        <DialogContent>
          {historyOf && <HistoryCard endpoint={`/api/v1/crm/${kind}/${historyOf._id}/history`} />}
        </DialogContent>
      </Dialog>
    </Card>
  )
}

export default RecordsTab