// src/views/crm/WorkOrderReview.js
//
// Step 2 after reading a work order or completion certificate with AI:
//   work order            → new contract (customer matched by name, or added)
//   completion certificate → update an existing contract (delivered value, end date, status)
// The document is saved to the Doc Library and linked to the contract.

import { useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import { RecordFields, fieldErrors } from './RecordFields'
import DocumentReader from './DocumentReader'
import { toDateInput, uploadCrmFile } from './crmShared'

export const WORK_ORDER_TYPES = ['work_order', 'completion_certificate']

// Same matching as the server: case, spaces and punctuation ignored.
const nameKey = s => String(s || '').toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim()

const guessStatus = (start, end) => {
  const today = new Date().toISOString().slice(0, 10)
  if (end && end < today) return 'Completed'
  if (start && start > today) return 'Upcoming'

  return 'Running'
}

const WorkOrderReview = ({ profile, read, lists = {}, onBack, onSaved }) => {
  const v = read.values || {}
  const isCompletion = read.doc_type === 'completion_certificate'

  const [customers, setCustomers] = useState([])
  const [contracts, setContracts] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [mode, setMode] = useState(isCompletion ? 'existing' : 'new')
  const [contractId, setContractId] = useState('')
  const [customerName, setCustomerName] = useState(v.client_name || '')
  const [newCustomer, setNewCustomer] = useState({ customer_type: '', state: '' })
  const [saving, setSaving] = useState(false)

  const start = toDateInput(v.start_date)
  const end = toDateInput(v.end_date || v.completion_date)
  const [values, setValues] = useState({
    project_category: v.project_category || '',
    status: isCompletion ? 'Completed' : guessStatus(start, end),
    work_order_no: v.work_order_no || '',
    start_date: start,
    end_date: end,
    contract_value_inr: v.contract_value_inr || '',
    delivered_value_inr: v.delivered_value_inr || '',
    delivery_scope_persons: v.delivery_scope_persons || '',
    location: v.location || '',
    catalogue_item_id: '',
    work_specifications: v.work_specifications || ''
  })

  useEffect(() => {
    const base = `/api/v1/crm/profiles/${profile._id}`
    Promise.all([
      axiosRequest.get(`${base}/customers`).catch(() => ({ data: [] })),
      axiosRequest.get(`${base}/contracts`).catch(() => ({ data: [] })),
      axiosRequest.get(`${base}/catalogue`).catch(() => ({ data: [] }))
    ]).then(([cu, ct, it]) => {
      setCustomers(cu?.data || [])
      setContracts(ct?.data || [])
      setItems(it?.data || [])
      // A completion certificate usually belongs to a contract with the same work order no.
      const wo = String(v.work_order_no || '').trim().toLowerCase()
      const match = wo && (ct?.data || []).find(c => String(c.work_order_no || '').trim().toLowerCase() === wo)
      if (match) setContractId(match._id)
      else if (isCompletion) setMode((ct?.data || []).length ? 'existing' : 'new')
      setLoading(false)
    })
  }, [profile._id, v.work_order_no, isCompletion])

  const matched = useMemo(() => customers.find(c => nameKey(c.customer_name) === nameKey(customerName)), [customers, customerName])

  const newFields = [
    { key: 'project_category', label: 'Project category', type: 'select:Project_Category', required: true },
    { key: 'status', label: 'Status', type: 'select:Contract_Status', required: true },
    { key: 'work_order_no', label: 'Work order no.', type: 'text' },
    { key: 'start_date', label: 'Start date', type: 'date', required: true },
    { key: 'end_date', label: 'End date', type: 'date', after: 'start_date', afterLabel: 'the start date' },
    { key: 'contract_value_inr', label: 'Contract value (INR)', type: 'amount' },
    { key: 'delivery_scope_persons', label: 'Team size (persons)', type: 'int' },
    { key: 'location', label: 'Location', type: 'text' },
    { key: 'catalogue_item_id', label: 'Catalogue item', type: 'ref', options: items.map(i => ({ value: i._id, label: `${i.item_name} (${i.item_code})` })) },
    { key: 'work_specifications', label: 'Scope of work', type: 'textarea', md: 12 }
  ]
  const updateFields = [
    { key: 'status', label: 'Status', type: 'select:Contract_Status', required: true },
    { key: 'end_date', label: 'Completion / end date', type: 'date' },
    { key: 'delivered_value_inr', label: 'Value of work done (INR)', type: 'amount' }
  ]
  const fields = mode === 'new' ? newFields : updateFields
  const errors = fieldErrors(fields, values)
  const chosen = contracts.find(c => c._id === contractId)
  const endBeforeStart = mode === 'existing' && chosen && values.end_date && values.end_date < toDateInput(chosen.start_date)
  const blocked = Object.values(errors).some(Boolean) || endBeforeStart ||
    (mode === 'new' && !customerName.trim()) || (mode === 'existing' && !contractId)

  const save = async () => {
    setSaving(true)
    try {
      const uploaded = read.file ? await uploadCrmFile(axiosRequest, read.file) : null
      const contract = Object.fromEntries(fields.map(f => [f.key, values[f.key]]).filter(([, x]) => x !== '' && x !== null && x !== undefined))
      const body = {
        contract,
        document: {
          ai_doc_type: read.doc_type,
          reference_no: values.work_order_no || v.work_order_no || '',
          issue_date: toDateInput(v.issue_date),
          file: uploaded || undefined
        }
      }
      if (mode === 'existing') body.contract_id = contractId
      else body.customer = matched ? { customer_id: matched._id } : { customer_name: customerName.trim(), ...Object.fromEntries(Object.entries(newCustomer).filter(([, x]) => x)) }
      const res = await axiosRequest.post(`/api/v1/crm/profiles/${profile._id}/apply-work-order`, body)
      toast.success(res?.message || 'Saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
        <Typography variant='h6' sx={{ flex: 1 }}>{isCompletion ? 'Completion certificate' : 'Work order'}</Typography>
        <ToggleButtonGroup size='small' exclusive value={mode} onChange={(_, m) => m && setMode(m)}>
          <ToggleButton value='new'>New contract</ToggleButton>
          <ToggleButton value='existing' disabled={!contracts.length}>Update a contract</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {mode === 'new' ? (
        <Box>
          <Typography variant='subtitle1' sx={{ fontWeight: 600, mb: 2 }}>Customer (client)</Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} md={6}>
              <Autocomplete
                freeSolo
                size='small'
                options={customers.map(c => c.customer_name)}
                inputValue={customerName}
                onInputChange={(_, val) => setCustomerName(val)}
                renderInput={params => (
                  <TextField
                    {...params}
                    label='Customer name *'
                    error={!customerName.trim()}
                    helperText={!customerName.trim() ? 'Required' : ' '}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} md={6} sx={{ display: 'flex', alignItems: 'flex-start', pt: theme => `${theme.spacing(4)} !important` }}>
              {customerName.trim() && (matched
                ? <Chip color='success' icon={<Icon icon='tabler:link' />} label={`Matches ${matched.customer_code} — ${matched.customer_name}`} />
                : <Chip color='info' icon={<Icon icon='tabler:user-plus' />} label='New customer will be added' />)}
            </Grid>
            {customerName.trim() && !matched && (
              <>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField select fullWidth size='small' label='Customer type' value={newCustomer.customer_type} onChange={e => setNewCustomer(s => ({ ...s, customer_type: e.target.value }))}>
                    <MenuItem value=''><em>Not set</em></MenuItem>
                    {(lists.Customer_Type || []).map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid item xs={12} sm={6} md={4}>
                  <TextField select fullWidth size='small' label='State' value={newCustomer.state} onChange={e => setNewCustomer(s => ({ ...s, state: e.target.value }))}>
                    <MenuItem value=''><em>Not set</em></MenuItem>
                    {(lists.State_UT || []).map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                  </TextField>
                </Grid>
              </>
            )}
          </Grid>
        </Box>
      ) : (
        <Box>
          <Typography variant='subtitle1' sx={{ fontWeight: 600, mb: 2 }}>Which contract is this for?</Typography>
          <TextField select fullWidth size='small' label='Contract *' value={contractId} onChange={e => setContractId(e.target.value)} error={!contractId} helperText={!contractId ? 'Choose the contract' : chosen ? `${chosen.customer_name || ''} · started ${toDateInput(chosen.start_date)}` : ' '}>
            {contracts.map(c => (
              <MenuItem key={c._id} value={c._id}>
                {c.contract_code}{c.work_order_no ? ` · ${c.work_order_no}` : ''} · {c.customer_name} · {c.status}
              </MenuItem>
            ))}
          </TextField>
          {v.client_name && <Typography variant='caption' color='text.secondary'>Client on the certificate: {v.client_name}</Typography>}
        </Box>
      )}

      <Box>
        <Typography variant='subtitle1' sx={{ fontWeight: 600, mb: 2 }}>{mode === 'new' ? 'Contract' : 'Values to update'}</Typography>
        <RecordFields fields={fields} values={values} errors={errors} lists={lists} onChange={(k, x) => setValues(s => ({ ...s, [k]: x }))} />
        {endBeforeStart && <Alert severity='error' sx={{ mt: 2 }}>The end date is before the contract start date.</Alert>}
      </Box>

      {read.file && (
        <Typography variant='body2' color='text.secondary'>
          <Icon icon='tabler:paperclip' fontSize='0.9rem' /> {read.file.name} will be saved in the Doc Library and linked to the contract
        </Typography>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Button variant='outlined' color='secondary' onClick={onBack} disabled={saving} startIcon={<Icon icon='tabler:arrow-left' />}>Back</Button>
        <Button variant='contained' onClick={save} disabled={saving || blocked} startIcon={saving ? <CircularProgress size={16} color='inherit' /> : <Icon icon='tabler:device-floppy' />}>
          {mode === 'new' ? (matched || !customerName.trim() ? 'Save contract & document' : 'Add customer, contract & document') : 'Update contract & save document'}
        </Button>
      </Box>
    </Box>
  )
}

// "Read a work order" from the Contracts tab: reader → review → save.
export const WorkOrderReaderDialog = ({ open, profile, lists, onClose, onSaved }) => {
  const [read, setRead] = useState(null)

  useEffect(() => {
    if (open) setRead(null)
  }, [open])

  const notWorkOrder = read && !WORK_ORDER_TYPES.includes(read.doc_type)

  return (
    <Dialog open={open} onClose={onClose} maxWidth='lg' fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        {read ? 'Check and save' : 'Read a work order or completion certificate'}
        <IconButton aria-label='Close' onClick={onClose}><Icon icon='tabler:x' /></IconButton>
      </DialogTitle>
      <DialogContent>
        {notWorkOrder ? (
          <Alert severity='warning' action={<Button color='inherit' size='small' onClick={() => setRead(null)}>Back</Button>}>
            This looks like a {read.doc_type_label || 'different document'}, not a work order. Use “Read a document” in the Doc Library for it.
          </Alert>
        ) : read ? (
          <WorkOrderReview profile={profile} read={read} lists={lists} onBack={() => setRead(null)} onSaved={d => { onSaved?.(d); onClose() }} />
        ) : (
          <DocumentReader confirmLabel='Next: check and save' onConfirm={setRead} />
        )}
      </DialogContent>
    </Dialog>
  )
}

export default WorkOrderReview