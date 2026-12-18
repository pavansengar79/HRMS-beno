// src/views/crm/AccessHistory.js
//
// Who owns a CRM record and who may see / edit it, and its change history.

import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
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
import axiosRequest from 'src/utils/AxiosInterceptor'
import { VISIBILITY, EDIT_ACCESS, PROFILE_FIELD_LABELS, fmtDate } from './crmShared'

const VIS_HELP = {
  Private: 'Only the owner, collaborators and observers',
  Team: 'Everyone in this company',
  Organisation: 'Everyone in the organisation'
}

const userLabel = u => (u ? `${u.name || u.email}${u.name ? ` (${u.email})` : ''}` : '')

export const AccessCard = ({ record, endpoint, canManage, onSaved }) => {
  const [users, setUsers] = useState([])
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    axiosRequest.get('/api/v1/crm/users').then(res => setUsers(res?.data || [])).catch(() => setUsers([]))
  }, [])

  useEffect(() => {
    setForm({
      responsible_owner: record.responsible_owner || null,
      collaborators: record.collaborators || [],
      observers: record.observers || [],
      visibility: record.visibility,
      edit_access: record.edit_access
    })
  }, [record])

  if (!form) return null
  const byId = id => users.find(u => String(u._id) === String(id))
  const dirty = JSON.stringify(form) !== JSON.stringify({
    responsible_owner: record.responsible_owner || null,
    collaborators: record.collaborators || [],
    observers: record.observers || [],
    visibility: record.visibility,
    edit_access: record.edit_access
  })

  const save = async () => {
    setSaving(true)
    try {
      const res = await axiosRequest.put(endpoint, form)
      toast.success(res?.message || 'Saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  const people = (key, label) => (
    <Autocomplete
      multiple
      size='small'
      disabled={!canManage}
      options={users.map(u => String(u._id))}
      getOptionLabel={id => userLabel(byId(id)) || 'Unknown user'}
      value={form[key].map(String)}
      onChange={(_, v) => setForm(f => ({ ...f, [key]: v }))}
      renderTags={(value, getTagProps) => value.map((id, i) => <Chip size='small' label={byId(id)?.name || byId(id)?.email || '…'} {...getTagProps({ index: i })} key={id} />)}
      renderInput={params => <TextField {...params} label={label} />}
    />
  )

  return (
    <Card>
      <CardHeader title='Ownership & access' subheader={canManage ? 'Who owns this profile and who may see or change it' : 'Only the owner or an admin can change this'} />
      <CardContent>
        <Grid container spacing={4}>
          <Grid item xs={12} md={6}>
            <Autocomplete
              size='small'
              disabled={!canManage}
              options={users.map(u => String(u._id))}
              getOptionLabel={id => userLabel(byId(id)) || 'Unknown user'}
              value={form.responsible_owner ? String(form.responsible_owner) : null}
              onChange={(_, v) => setForm(f => ({ ...f, responsible_owner: v }))}
              renderInput={params => <TextField {...params} label='Responsible owner' helperText='Gets the expiry reminders' />}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField select fullWidth size='small' label='Visibility' disabled={!canManage} value={form.visibility} onChange={e => setForm(f => ({ ...f, visibility: e.target.value }))} helperText={VIS_HELP[form.visibility]}>
              {VISIBILITY.map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <TextField select fullWidth size='small' label='Who can edit' disabled={!canManage} value={form.edit_access} onChange={e => setForm(f => ({ ...f, edit_access: e.target.value }))}>
              {EDIT_ACCESS.map(v => <MenuItem key={v} value={v}>{v}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} md={6}>{people('collaborators', 'Collaborators (can edit)')}</Grid>
          <Grid item xs={12} md={6}>{people('observers', 'Observers (view only)')}</Grid>
        </Grid>
        {canManage && dirty && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 4 }}>
            <Button variant='contained' disabled={saving} onClick={save}>Save access</Button>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}

const showValue = v => {
  if (v === null || v === undefined || v === '') return '—'
  if (Array.isArray(v)) {
    if (v.length && typeof v[0] === 'object') return `${v.length} row(s)`

    return v.join(', ') || '—'
  }
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return fmtDate(v)
  if (typeof v === 'object') return JSON.stringify(v)

  return String(v)
}

export const HistoryCard = ({ endpoint }) => {
  const [rows, setRows] = useState(null)

  useEffect(() => {
    axiosRequest.get(endpoint, { params: { limit: 100 } }).then(res => setRows(res?.data || [])).catch(() => setRows([]))
  }, [endpoint])

  if (!rows) return <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>
  if (!rows.length) return <Alert severity='info'>No changes yet.</Alert>

  return (
    <Card>
      <CardHeader title='Change history' subheader='Every change is kept with the old and the new value' />
      <Box sx={{ overflowX: 'auto' }}>
        <Table size='small'>
          <TableHead>
            <TableRow>
              <TableCell>When</TableCell>
              <TableCell>Who</TableCell>
              <TableCell>What</TableCell>
              <TableCell>Changes</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(h => (
              <TableRow key={h._id}>
                <TableCell sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                  {new Date(h.changed_on).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  <Typography variant='caption' display='block' color='text.secondary'>v{h.version_no}</Typography>
                </TableCell>
                <TableCell sx={{ verticalAlign: 'top' }}>{h.changed_by_email || '—'}</TableCell>
                <TableCell sx={{ verticalAlign: 'top' }}>
                  <Chip size='small' label={h.action} />
                  {h.change_reason && <Typography variant='caption' display='block' color='text.secondary' sx={{ mt: 1 }}>{h.change_reason}</Typography>}
                </TableCell>
                <TableCell sx={{ verticalAlign: 'top' }}>
                  {(h.changes || []).map(c => (
                    <Typography key={c.field} variant='body2'>
                      <strong>{PROFILE_FIELD_LABELS[c.field] || c.field.replace(/_/g, ' ')}</strong>: {showValue(c.old_value)} → {showValue(c.new_value)}
                    </Typography>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Card>
  )
}