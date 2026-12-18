// src/views/crm/ApplyReview.js
//
// Step 2 after reading a document: compare what the document says with
// what the profile has now, tick the values to use, then save the document
// to the Doc Library and update the profile in one go.

import { useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import { PROFILE_FIELD_LABELS, toDateInput, fmtDate, fmtINR, uploadCrmFile } from './crmShared'

const shown = (key, v) => {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return '—'
  if (Array.isArray(v)) return v.join(', ')
  if (key === 'date_of_incorporation') return fmtDate(v)
  if (/_inr$/.test(key)) return fmtINR(v)

  return String(v)
}

const same = (key, a, b) => {
  if (key === 'date_of_incorporation') return toDateInput(a) === toDateInput(b)
  if (Array.isArray(a)) return b.every(x => a.includes(x))

  return String(a ?? '').trim().toUpperCase() === String(b ?? '').trim().toUpperCase()
}

// "2023-24: 12345\n2022-23: 999" → [{ financial_year, turnover_inr }]
const parseTurnover = text =>
  String(text || '')
    .split('\n')
    .map(line => line.split(':'))
    .filter(p => p.length >= 2 && p[0].trim())
    .map(([fy, ...rest]) => ({ financial_year: fy.trim(), turnover_inr: rest.join(':').trim() }))

const ApplyReview = ({ profile, read, lists = {}, canUpdateProfile, onBack, onSaved }) => {
  const { doc_type: docType, values = {}, fields = [], file } = read
  const docTypeLabel = read.doc_type_label

  // Profile values found in the document
  const candidates = useMemo(() => {
    const out = []
    for (const f of fields) {
      if (!f.target?.startsWith('profile.')) continue
      const key = f.target.slice(8)
      const raw = values[f.key]
      if (raw === undefined || String(raw).trim() === '') continue
      const value = key === 'iso_certifications' ? [String(raw).trim()] : String(raw).trim()
      if (out.some(c => c.key === key)) continue
      const current = profile?.[key]
      out.push({ key, label: PROFILE_FIELD_LABELS[key] || f.label, value, current, same: same(key, current, value) })
    }

    return out
  }, [fields, values, profile])

  const turnover = useMemo(() => {
    const f = fields.find(x => x.target === 'turnover')

    return f ? parseTurnover(values[f.key]) : []
  }, [fields, values])

  const hasContractValues = fields.some(f => f.target?.startsWith('contract.') && String(values[f.key] || '').trim())

  const [ticked, setTicked] = useState(() => Object.fromEntries(candidates.map(c => [c.key, !c.same])))
  const [useTurnover, setUseTurnover] = useState(turnover.length > 0)
  const [doc, setDoc] = useState(() => {
    const t = fields.find(f => f.key === 'document_title')

    return {
      category: read.category || '',
      document: docTypeLabel && docType !== 'other' ? docTypeLabel : (t ? values[t.key] || '' : ''),
      reference_no: values.reference_no || '',
      issue_date: toDateInput(values.issue_date),
      valid_till: toDateInput(values.valid_till),
      financial_year: ''
    }
  })
  const [saving, setSaving] = useState(false)

  const picked = canUpdateProfile ? candidates.filter(c => ticked[c.key] && !c.same) : []
  const turnoverRows = canUpdateProfile && useTurnover ? turnover : []

  const save = async () => {
    if (!doc.category || !doc.document.trim()) {
      toast.error('Choose a category and enter the document name')

      return
    }
    setSaving(true)
    try {
      const uploaded = file ? await uploadCrmFile(axiosRequest, file) : null
      const document = {
        ...doc,
        ai_doc_type: docType && docType !== 'other' ? docType : undefined,
        file: uploaded || undefined
      }
      let res
      if (canUpdateProfile) {
        res = await axiosRequest.post(`/api/v1/crm/profiles/${profile._id}/apply-document`, {
          document,
          profile_values: Object.fromEntries(picked.map(c => [c.key, c.value])),
          turnover: turnoverRows
        })
      } else {
        res = await axiosRequest.post(`/api/v1/crm/profiles/${profile._id}/documents`, document)
      }
      toast.success(res?.message || 'Saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <Box>
        <Typography variant='h6' sx={{ mb: 3 }}>Document</Typography>
        <Grid container spacing={3}>
          <Grid item xs={12} sm={6} md={4}>
            <TextField select fullWidth size='small' label='Category' value={doc.category} onChange={e => setDoc(d => ({ ...d, category: e.target.value }))}>
              {(lists.Doc_Category || []).map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6} md={8}>
            <TextField fullWidth size='small' label='Document name' value={doc.document} onChange={e => setDoc(d => ({ ...d, document: e.target.value }))} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField fullWidth size='small' label='Reference / certificate no.' value={doc.reference_no} onChange={e => setDoc(d => ({ ...d, reference_no: e.target.value }))} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField select fullWidth size='small' label='Financial year' value={doc.financial_year} onChange={e => setDoc(d => ({ ...d, financial_year: e.target.value }))}>
              <MenuItem value=''><em>Not set</em></MenuItem>
              {(lists.Financial_Year || []).map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField fullWidth size='small' type='date' label='Issue date' InputLabelProps={{ shrink: true }} value={doc.issue_date} onChange={e => setDoc(d => ({ ...d, issue_date: e.target.value }))} />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField fullWidth size='small' type='date' label='Valid till' InputLabelProps={{ shrink: true }} value={doc.valid_till} onChange={e => setDoc(d => ({ ...d, valid_till: e.target.value }))} helperText={doc.valid_till ? '' : 'Add it to get expiry reminders'} />
          </Grid>
        </Grid>
        {file && (
          <Typography variant='body2' color='text.secondary' sx={{ mt: 2 }}>
            <Icon icon='tabler:paperclip' fontSize='0.9rem' /> {file.name} will be attached
          </Typography>
        )}
      </Box>

      {canUpdateProfile && candidates.length > 0 && (
        <Box>
          <Typography variant='h6'>Put into the seller profile</Typography>
          <Typography variant='body2' color='text.secondary' sx={{ mb: 2 }}>Tick the values to use. Values that are already the same are skipped.</Typography>
          <Table size='small'>
            <TableHead>
              <TableRow>
                <TableCell padding='checkbox' />
                <TableCell>Field</TableCell>
                <TableCell>Now in profile</TableCell>
                <TableCell>From the document</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {candidates.map(c => (
                <TableRow key={c.key} sx={c.same ? { opacity: 0.6 } : undefined}>
                  <TableCell padding='checkbox'>
                    <Checkbox
                      size='small'
                      disabled={c.same}
                      checked={!c.same && Boolean(ticked[c.key])}
                      onChange={e => setTicked(t => ({ ...t, [c.key]: e.target.checked }))}
                      inputProps={{ 'aria-label': `Use ${c.label}` }}
                    />
                  </TableCell>
                  <TableCell>{c.label}</TableCell>
                  <TableCell sx={{ color: 'text.secondary' }}>{shown(c.key, c.current)}</TableCell>
                  <TableCell sx={{ fontWeight: c.same ? 400 : 600 }}>
                    {shown(c.key, c.value)}
                    {c.same && <Typography component='span' variant='caption' sx={{ ml: 1 }}>(same)</Typography>}
                    {!c.same && c.current && String(c.current) !== '' && (!Array.isArray(c.current) || c.current.length > 0) && c.key !== 'iso_certifications' && (
                      <Typography component='span' variant='caption' color='text.secondary' sx={{ ml: 1, fontStyle: 'italic' }}>(will replace)</Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      {canUpdateProfile && turnover.length > 0 && (
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Checkbox checked={useTurnover} onChange={e => setUseTurnover(e.target.checked)} inputProps={{ 'aria-label': 'Use turnover' }} />
            <Typography variant='h6'>Turnover from the certificate</Typography>
          </Box>
          <Table size='small'>
            <TableBody>
              {turnover.map(r => {
                const now = (profile?.turnover || []).find(t => t.financial_year === r.financial_year)

                return (
                  <TableRow key={r.financial_year}>
                    <TableCell>{r.financial_year}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{now ? `now ${fmtINR(now.turnover_inr)}` : 'new year'}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{fmtINR(r.turnover_inr)}</TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      )}

      {!canUpdateProfile && candidates.length > 0 && (
        <Alert severity='info'>You can save the document. Only people who can edit the seller profile can put its values into the profile.</Alert>
      )}
      {hasContractValues && (
        <Alert severity='info' variant='outlined'>Work order values (client, value, dates) will be used when Contracts are added in the next phase. The document is saved now.</Alert>
      )}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Button variant='outlined' color='secondary' onClick={onBack} disabled={saving} startIcon={<Icon icon='tabler:arrow-left' />}>Back</Button>
        <Button variant='contained' onClick={save} disabled={saving} startIcon={saving ? <CircularProgress size={16} color='inherit' /> : <Icon icon='tabler:device-floppy' />}>
          {picked.length + turnoverRows.length ? `Save document & update ${picked.length + turnoverRows.length} value(s)` : 'Save document'}
        </Button>
      </Box>
    </Box>
  )
}

export default ApplyReview