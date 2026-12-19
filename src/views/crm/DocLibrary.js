// src/views/crm/DocLibrary.js
//
// Doc Library of a seller profile:
//   • checklist of standard tender documents (missing ones in red)
//   • all documents with validity status and expiry
//   • add a document by hand, or read it with AI and fill the profile

import { useCallback, useEffect, useRef, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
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
import DocumentReader from './DocumentReader'
import ApplyReview from './ApplyReview'
import WorkOrderReview, { WORK_ORDER_TYPES } from './WorkOrderReview'
import { StatusChip, fmtDate, toDateInput, uploadCrmFile } from './crmShared'

const MAX_MB = 10
const emptyDoc = { category: '', document: '', reference_no: '', financial_year: '', issue_date: '', valid_till: '', remarks: '', checklist_key: null }

// ── Add / edit a document by hand ───────────────────────────
export const DocumentDialog = ({ open, profileId, initial, lists, onClose, onSaved, contractId }) => {
  const editing = Boolean(initial?._id)
  const inputRef = useRef(null)
  const [doc, setDoc] = useState(emptyDoc)
  const [file, setFile] = useState(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setDoc({
      ...emptyDoc,
      ...(initial || {}),
      issue_date: toDateInput(initial?.issue_date),
      valid_till: toDateInput(initial?.valid_till)
    })
    setFile(null)
    setReason('')
  }, [open, initial])

  const set = (k, v) => setDoc(d => ({ ...d, [k]: v }))
  const dateError = doc.issue_date && doc.valid_till && doc.valid_till < doc.issue_date ? 'Cannot be before the issue date' : ''

  const pick = e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`File is too large. Maximum size is ${MAX_MB} MB`)
    setFile(f)
  }

  const save = async () => {
    setSaving(true)
    try {
      const body = {
        category: doc.category,
        document: doc.document,
        reference_no: doc.reference_no,
        financial_year: doc.financial_year,
        issue_date: doc.issue_date,
        valid_till: doc.valid_till,
        remarks: doc.remarks
      }
      if (!editing) body.checklist_key = doc.checklist_key || undefined
      if (!editing && contractId) body.contract_id = contractId
      if (file) body.file = await uploadCrmFile(axiosRequest, file)
      if (reason.trim()) body.change_reason = reason.trim()
      const res = editing
        ? await axiosRequest.put(`/api/v1/crm/documents/${initial._id}`, body)
        : await axiosRequest.post(`/api/v1/crm/profiles/${profileId}/documents`, body)
      toast.success(res?.message || 'Saved')
      onSaved?.()
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth='md' fullWidth>
      <DialogTitle>{editing ? `Edit ${initial.doc_code}` : contractId ? 'Add document to this contract' : 'Add document'}</DialogTitle>
      <DialogContent>
        <Grid container spacing={3} sx={{ pt: 2 }}>
          <Grid item xs={12} sm={5}>
            <TextField select fullWidth size='small' label='Category' value={doc.category} onChange={e => set('category', e.target.value)}>
              {(lists.Doc_Category || []).map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={7}>
            <TextField fullWidth size='small' label='Document name' value={doc.document} onChange={e => set('document', e.target.value)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size='small' label='Reference / certificate no.' value={doc.reference_no} onChange={e => set('reference_no', e.target.value)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField select fullWidth size='small' label='Financial year' value={doc.financial_year || ''} onChange={e => set('financial_year', e.target.value)}>
              <MenuItem value=''><em>Not set</em></MenuItem>
              {(lists.Financial_Year || []).map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size='small' type='date' label='Issue date' InputLabelProps={{ shrink: true }} value={doc.issue_date} onChange={e => set('issue_date', e.target.value)} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField
              fullWidth
              size='small'
              type='date'
              label='Valid till'
              InputLabelProps={{ shrink: true }}
              value={doc.valid_till}
              onChange={e => set('valid_till', e.target.value)}
              error={Boolean(dateError)}
              helperText={dateError || 'Leave empty if it never expires'}
            />
          </Grid>
          <Grid item xs={12}>
            <TextField fullWidth size='small' label='Remarks' value={doc.remarks || ''} onChange={e => set('remarks', e.target.value)} />
          </Grid>
          <Grid item xs={12} sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
            <input ref={inputRef} type='file' hidden accept='.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx' onChange={pick} />
            <Button variant='outlined' size='small' startIcon={<Icon icon='tabler:upload' />} onClick={() => inputRef.current?.click()}>
              {file ? 'Change file' : initial?.file?.url ? 'Replace file' : 'Attach file'}
            </Button>
            <Typography variant='body2' color='text.secondary'>
              {file ? file.name : initial?.file?.original_name || (initial?.file?.url ? 'File attached' : 'No file yet')}
            </Typography>
          </Grid>
          {editing && (
            <Grid item xs={12}>
              <TextField fullWidth size='small' label='Reason for change (optional)' value={reason} onChange={e => setReason(e.target.value)} />
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button color='secondary' onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant='contained' onClick={save} disabled={saving || !doc.category || !doc.document.trim() || Boolean(dateError)} startIcon={saving ? <CircularProgress size={16} color='inherit' /> : null}>
          Save
        </Button>
      </DialogActions>
    </Dialog>
  )
}

// ── Doc Library ─────────────────────────────────────────────
const DocLibrary = ({ profile, lists = {}, canCreate, canUpdate, canUpdateProfile, onProfileChanged }) => {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showArchived, setShowArchived] = useState(false)
  const [editing, setEditing] = useState(null)        // document (or checklist prefill) in the dialog
  const [aiOpen, setAiOpen] = useState(false)
  const [read, setRead] = useState(null)              // values confirmed in the reader
  const [archiveDoc, setArchiveDoc] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await axiosRequest.get(`/api/v1/crm/profiles/${profile._id}/documents`, { params: { include_archived: showArchived ? 'true' : undefined } })
      setData(res?.data || null)
    } catch (err) {
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [profile._id, showArchived])

  useEffect(() => { load() }, [load])

  const afterSave = () => {
    setEditing(null)
    load()
    onProfileChanged?.()
  }

  const doArchive = async () => {
    const d = archiveDoc
    setArchiveDoc(null)
    try {
      const res = await axiosRequest.patch(`/api/v1/crm/documents/${d._id}/archive`, { archived: d.record_status !== 'Archived' })
      toast.success(res?.message || 'Done')
      load()
      onProfileChanged?.()
    } catch (err) {
      // shown by the global error handler
    }
  }

  if (loading && !data) return <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>
  if (!data) return <Alert severity='error'>Could not load the Doc Library.</Alert>

  const c = data.counts

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <Card>
        <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 260 }}>
            <Typography variant='h6'>Document readiness</Typography>
            <Typography variant='body2' color='text.secondary'>
              {c.mandatory_available} of {c.mandatory_total} required documents on file · {c.documents_on_file} document(s) in total
            </Typography>
          </Box>
          {c.mandatory_missing > 0 && <Chip color='error' variant='outlined' label={`${c.mandatory_missing} missing`} />}
          {c.expiring > 0 && <Chip color='warning' label={`${c.expiring} expiring soon`} />}
          {c.expired > 0 && <Chip color='error' label={`${c.expired} expired`} />}
          {canCreate && (
            <>
              <Button variant='contained' startIcon={<Icon icon='tabler:wand' />} onClick={() => { setRead(null); setAiOpen(true) }}>
                Read a document
              </Button>
              <Button variant='outlined' startIcon={<Icon icon='tabler:plus' />} onClick={() => setEditing({ ...emptyDoc })}>
                Add by hand
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={6}>
        <Grid item xs={12}>
          <Card>
            <CardHeader
              title='Documents'
              action={<FormControlLabel control={<Switch size='small' checked={showArchived} onChange={e => setShowArchived(e.target.checked)} />} label='Show archived' />}
            />
            {data.documents.length === 0 ? (
              <CardContent><Alert severity='info'>No documents yet. Use “Read a document” to upload one and fill the profile from it.</Alert></CardContent>
            ) : (
              <Box sx={{ overflowX: 'auto' }}>
                <Table size='small'>
                  <TableHead>
                    <TableRow>
                      <TableCell>Document</TableCell>
                      <TableCell>Ref. no.</TableCell>
                      <TableCell>Valid till</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align='right'>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.documents.map(d => (
                      <TableRow key={d._id} hover sx={d.record_status === 'Archived' ? { opacity: 0.55 } : undefined}>
                        <TableCell>
                          <Typography variant='body2' sx={{ fontWeight: 500 }}>{d.document}</Typography>
                          <Typography variant='caption' color='text.secondary'>{d.doc_code} · {d.category}{d.contract_code ? ` · ${d.contract_code}` : ''}{d.record_status === 'Archived' ? ' · archived' : ''}</Typography>
                        </TableCell>
                        <TableCell>{d.reference_no || '—'}</TableCell>
                        <TableCell sx={{ whiteSpace: 'nowrap' }}>{fmtDate(d.valid_till)}</TableCell>
                        <TableCell><StatusChip status={d.validity_status} days={d.days_to_expiry} /></TableCell>
                        <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>
                          {d.file?.url && (
                            <Tooltip title='Open file'>
                              <IconButton size='small' component={Link} href={d.file.url} target='_blank' rel='noopener noreferrer' aria-label='Open file'>
                                <Icon icon='tabler:file-download' fontSize='1.1rem' />
                              </IconButton>
                            </Tooltip>
                          )}
                          {canUpdate && d.record_status !== 'Archived' && (
                            <Tooltip title='Edit'>
                              <IconButton size='small' aria-label={`Edit ${d.doc_code}`} onClick={() => setEditing(d)}>
                                <Icon icon='tabler:pencil' fontSize='1.1rem' />
                              </IconButton>
                            </Tooltip>
                          )}
                          {canUpdate && (
                            <Tooltip title={d.record_status === 'Archived' ? 'Restore' : 'Archive'}>
                              <IconButton size='small' aria-label={`${d.record_status === 'Archived' ? 'Restore' : 'Archive'} ${d.doc_code}`} onClick={() => setArchiveDoc(d)}>
                                <Icon icon={d.record_status === 'Archived' ? 'tabler:arrow-back-up' : 'tabler:archive'} fontSize='1.1rem' />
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
          </Card>
        </Grid>
        <Grid item xs={12}>
          <Card>
            <CardHeader
              title='Checklist'
              subheader={data.checklist_is_default ? 'Standard tender documents' : "Your organisation's list"}
            />
            <Table size='small'>
              <TableBody>
                {data.checklist.map(item => (
                  <TableRow key={item.key} hover>
                    <TableCell>
                      <Typography variant='body2' sx={{ fontWeight: 500 }}>{item.document}</Typography>
                      <Typography variant='caption' color='text.secondary'>
                        {item.category}{item.is_mandatory ? '' : ' · optional'}{item.doc_code ? ` · ${item.doc_code}` : ''}
                      </Typography>
                    </TableCell>
                    <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>
                      <StatusChip status={item.status} />
                      {canCreate && item.status !== 'Available' && (
                        <Tooltip title={item.status === 'Missing' ? 'Add this document' : 'Add the renewed copy'}>
                          <IconButton
                            size='small'
                            sx={{ ml: 1 }}
                            aria-label={`Add ${item.document}`}
                            onClick={() => setEditing({ ...emptyDoc, category: item.category, document: item.document, checklist_key: item.key })}
                          >
                            <Icon icon='tabler:upload' fontSize='1.1rem' />
                          </IconButton>
                        </Tooltip>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </Grid>

      </Grid>

      <DocumentDialog
        open={Boolean(editing)}
        profileId={profile._id}
        initial={editing}
        lists={lists}
        onClose={() => setEditing(null)}
        onSaved={afterSave}
      />

      <Dialog open={aiOpen} onClose={() => setAiOpen(false)} maxWidth='lg' fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          {read ? 'Check and save' : 'Read a document'}
          <IconButton aria-label='Close' onClick={() => setAiOpen(false)}><Icon icon='tabler:x' /></IconButton>
        </DialogTitle>
        <DialogContent>
          {read && WORK_ORDER_TYPES.includes(read.doc_type) ? (
            <WorkOrderReview
              profile={profile}
              read={read}
              lists={lists}
              onBack={() => setRead(null)}
              onSaved={() => { setAiOpen(false); setRead(null); load(); onProfileChanged?.() }}
            />
          ) : read ? (
            <ApplyReview
              profile={profile}
              read={read}
              lists={lists}
              canUpdateProfile={canUpdateProfile}
              onBack={() => setRead(null)}
              onSaved={() => { setAiOpen(false); setRead(null); load(); onProfileChanged?.() }}
            />
          ) : (
            <DocumentReader confirmLabel='Next: check and save' onConfirm={setRead} />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(archiveDoc)} onClose={() => setArchiveDoc(null)}>
        <DialogTitle>{archiveDoc?.record_status === 'Archived' ? 'Restore document?' : 'Archive document?'}</DialogTitle>
        <DialogContent>
          <Typography>
            {archiveDoc?.record_status === 'Archived'
              ? `${archiveDoc?.document} (${archiveDoc?.doc_code}) will be back in the library.`
              : `${archiveDoc?.document} (${archiveDoc?.doc_code}) will be hidden from the library and the checklist. Nothing is deleted — you can restore it later.`}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button color='secondary' onClick={() => setArchiveDoc(null)}>Cancel</Button>
          <Button variant='contained' color={archiveDoc?.record_status === 'Archived' ? 'primary' : 'error'} onClick={doArchive}>
            {archiveDoc?.record_status === 'Archived' ? 'Restore' : 'Archive'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default DocLibrary