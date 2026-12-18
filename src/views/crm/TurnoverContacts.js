// src/views/crm/TurnoverContacts.js
//
// Turnover by financial year and the company contacts (authorised signatory,
// tender coordinator, technical and accounts contact) of a seller profile.

import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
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
import { CONTACT_ROLES, fmtINR, checkField } from './crmShared'

const fyOk = fy => {
  const m = /^(\d{4})-(\d{2})$/.exec(fy || '')

  return Boolean(m) && Number(m[2]) === (Number(m[1]) + 1) % 100
}

export const TurnoverCard = ({ profile, lists = {}, canEdit, onSaved }) => {
  const toRows = p => (p?.turnover || []).map(r => ({ financial_year: r.financial_year, turnover_inr: String(r.turnover_inr ?? ''), source_doc_id: r.source_doc_id || null }))
  const [rows, setRows] = useState(toRows(profile))
  const [saving, setSaving] = useState(false)
  useEffect(() => setRows(toRows(profile)), [profile])

  const years = rows.map(r => r.financial_year)
  const rowError = (r, i) => {
    if (!fyOk(r.financial_year)) return 'Choose the year'
    if (years.indexOf(r.financial_year) !== i) return 'Year entered twice'
    if (String(r.turnover_inr).trim() === '') return 'Enter the amount'

    return ''
  }
  const hasErrors = rows.some((r, i) => rowError(r, i))
  const dirty = JSON.stringify(rows) !== JSON.stringify(toRows(profile))
  const fyOptions = (lists.Financial_Year || []).slice().reverse()

  const update = (i, key, value) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)))

  const save = async () => {
    setSaving(true)
    try {
      const res = await axiosRequest.put(`/api/v1/crm/profiles/${profile._id}/turnover`, { turnover: rows })
      toast.success(res?.message || 'Turnover saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  const s = profile?.summary || {}

  return (
    <Card>
      <CardHeader
        title='Turnover'
        subheader='Audited / CA certified turnover by financial year'
        action={canEdit && (
          <Button size='small' startIcon={<Icon icon='tabler:plus' />} onClick={() => setRows(rs => [{ financial_year: '', turnover_inr: '' }, ...rs])}>
            Add year
          </Button>
        )}
      />
      <CardContent>
        <Box sx={{ display: 'flex', gap: 6, mb: 4, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant='body2' color='text.secondary'>Average annual turnover (last 3 FY)</Typography>
            <Typography variant='h5'>{fmtINR(s.average_turnover_last3)}</Typography>
            {s.turnover_years_counted?.length > 0 && (
              <Typography variant='caption' color='text.secondary'>{s.turnover_years_counted.join(', ')}</Typography>
            )}
          </Box>
        </Box>
        {rows.length === 0 ? (
          <Alert severity='info'>No turnover added yet. Add it by hand or read a CA turnover certificate in the Doc Library.</Alert>
        ) : (
          <Table size='small'>
            <TableHead>
              <TableRow>
                <TableCell width='35%'>Financial year</TableCell>
                <TableCell>Turnover (INR)</TableCell>
                {canEdit && <TableCell width={50} />}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <TextField
                      select
                      size='small'
                      fullWidth
                      disabled={!canEdit}
                      value={r.financial_year}
                      onChange={e => update(i, 'financial_year', e.target.value)}
                      error={!fyOk(r.financial_year) || years.indexOf(r.financial_year) !== i}
                    >
                      {[...new Set([...fyOptions, r.financial_year].filter(Boolean))].map(fy => <MenuItem key={fy} value={fy}>{fy}</MenuItem>)}
                    </TextField>
                  </TableCell>
                  <TableCell>
                    <TextField
                      size='small'
                      fullWidth
                      disabled={!canEdit}
                      placeholder='e.g. 2.5 crore or 25000000'
                      value={r.turnover_inr}
                      onChange={e => update(i, 'turnover_inr', e.target.value)}
                      helperText={rowError(r, i) || (r.turnover_inr ? fmtINR(r.turnover_inr) : '')}
                      error={Boolean(rowError(r, i))}
                      InputProps={r.source_doc_id ? { endAdornment: <Tooltip title='Read from a CA certificate'><Box component='span' sx={{ display: 'flex' }}><Icon icon='tabler:file-certificate' fontSize='1.1rem' /></Box></Tooltip> } : undefined}
                    />
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <IconButton size='small' aria-label='Remove year' onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}>
                        <Icon icon='tabler:trash' fontSize='1.1rem' />
                      </IconButton>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {canEdit && dirty && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2, mt: 4 }}>
            <Button variant='outlined' color='secondary' onClick={() => setRows(toRows(profile))}>Undo</Button>
            <Button variant='contained' disabled={hasErrors || saving} onClick={save}>Save turnover</Button>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}

const emptyContact = role => ({ contact_role: role, person_name: '', designation: '', phone: '', email: '' })

export const ContactsCard = ({ profile, canEdit, onSaved }) => {
  const toRows = p => (p?.contacts || []).map(c => ({ _id: c._id, contact_role: c.contact_role, person_name: c.person_name || '', designation: c.designation || '', phone: c.phone || '', email: c.email || '' }))
  const [rows, setRows] = useState(toRows(profile))
  const [saving, setSaving] = useState(false)
  useEffect(() => setRows(toRows(profile)), [profile])

  const dirty = JSON.stringify(rows) !== JSON.stringify(toRows(profile))
  const errorOf = (r, key) => {
    if (key === 'person_name' && !r.person_name.trim()) return 'Name is required'
    if (key === 'email') return checkField('email', r.email)
    if (key === 'phone' && r.phone && !/^[+0-9][0-9 -]{6,18}$/.test(r.phone)) return 'Phone looks wrong'

    return ''
  }
  const hasErrors = rows.some(r => ['person_name', 'email', 'phone'].some(k => errorOf(r, k)))
  const missing = CONTACT_ROLES.filter(role => !rows.some(r => r.contact_role === role))
  const update = (i, key, value) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)))

  const save = async () => {
    setSaving(true)
    try {
      const res = await axiosRequest.put(`/api/v1/crm/profiles/${profile._id}/contacts`, { contacts: rows })
      toast.success(res?.message || 'Contacts saved')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader
        title='Authorised signatory & contacts'
        subheader='People named in tender forms'
        action={canEdit && (
          <Button size='small' startIcon={<Icon icon='tabler:plus' />} onClick={() => setRows(rs => [...rs, emptyContact(missing[0] || CONTACT_ROLES[0])])}>
            Add contact
          </Button>
        )}
      />
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {missing.length > 0 && (
          <Alert severity='info' variant='outlined'>Not added yet: {missing.join(', ')}</Alert>
        )}
        {rows.map((r, i) => (
          <Grid container spacing={3} key={r._id || `new-${i}`} sx={{ alignItems: 'flex-start' }}>
            <Grid item xs={12} md={3}>
              <TextField select size='small' fullWidth label='Role' disabled={!canEdit} value={r.contact_role} onChange={e => update(i, 'contact_role', e.target.value)}>
                {CONTACT_ROLES.map(role => <MenuItem key={role} value={role}>{role}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2.5}>
              <TextField size='small' fullWidth label='Name' disabled={!canEdit} value={r.person_name} onChange={e => update(i, 'person_name', e.target.value)} error={Boolean(errorOf(r, 'person_name'))} helperText={errorOf(r, 'person_name')} />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField size='small' fullWidth label='Designation' disabled={!canEdit} value={r.designation} onChange={e => update(i, 'designation', e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6} md={1.75}>
              <TextField size='small' fullWidth label='Phone' disabled={!canEdit} value={r.phone} onChange={e => update(i, 'phone', e.target.value)} error={Boolean(errorOf(r, 'phone'))} helperText={errorOf(r, 'phone')} />
            </Grid>
            <Grid item xs={12} sm={6} md={2.25}>
              <TextField size='small' fullWidth label='Email' disabled={!canEdit} value={r.email} onChange={e => update(i, 'email', e.target.value)} error={Boolean(errorOf(r, 'email'))} helperText={errorOf(r, 'email')} />
            </Grid>
            {canEdit && (
              <Grid item xs={12} md={0.5}>
                <IconButton size='small' aria-label='Remove contact' onClick={() => setRows(rs => rs.filter((_, j) => j !== i))}>
                  <Icon icon='tabler:trash' fontSize='1.1rem' />
                </IconButton>
              </Grid>
            )}
          </Grid>
        ))}
        {canEdit && dirty && (
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button variant='outlined' color='secondary' onClick={() => setRows(toRows(profile))}>Undo</Button>
            <Button variant='contained' disabled={hasErrors || saving} onClick={save}>Save contacts</Button>
          </Box>
        )}
      </CardContent>
    </Card>
  )
}