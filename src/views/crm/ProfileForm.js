// src/views/crm/ProfileForm.js
//
// Seller profile details (sections 1–3 of the Company Information form).
// Only changed fields are sent; the server keeps the history of every change.

import { useEffect, useMemo, useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import { PROFILE_SECTIONS, checkField, toDateInput, fmtINR } from './crmShared'

const toFormValue = (field, v) => {
  if (field.type === 'date') return toDateInput(v)
  if (field.type.startsWith('multi:')) return Array.isArray(v) ? v : []
  if (v === null || v === undefined) return ''

  return String(v)
}

const FIELDS = PROFILE_SECTIONS.flatMap(s => s.fields)

const ProfileForm = ({ profile, lists = {}, canEdit, onSaved }) => {
  const initial = useMemo(
    () => Object.fromEntries(FIELDS.map(f => [f.key, toFormValue(f, profile?.[f.key])])),
    [profile]
  )
  const [values, setValues] = useState(initial)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => setValues(initial), [initial])

  const changed = FIELDS.filter(f => JSON.stringify(values[f.key]) !== JSON.stringify(initial[f.key]))
  const errors = Object.fromEntries(
    FIELDS.map(f => [f.key, f.required && !String(values[f.key] || '').trim() ? 'Required' : checkField(f.check, values[f.key])])
  )
  const hasErrors = changed.some(f => errors[f.key])

  const set = (key, value) => setValues(v => ({ ...v, [key]: value }))

  const save = async () => {
    if (!changed.length) return
    setSaving(true)
    try {
      const body = Object.fromEntries(changed.map(f => [f.key, values[f.key]]))
      if (reason.trim()) body.change_reason = reason.trim()
      const res = await axiosRequest.put(`/api/v1/crm/profiles/${profile._id}`, body)
      toast.success(res?.message || 'Profile saved')
      setReason('')
      onSaved?.(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  const renderField = f => {
    const common = {
      fullWidth: true,
      size: 'small',
      label: f.label,
      disabled: !canEdit,
      error: Boolean(errors[f.key]),
      helperText: errors[f.key] || (f.type === 'amount' && values[f.key] ? fmtINR(values[f.key]) : ' ')
    }
    if (f.type.startsWith('select:')) {
      const options = lists[f.type.slice(7)] || []

      return (
        <TextField select {...common} value={values[f.key]} onChange={e => set(f.key, e.target.value)}>
          <MenuItem value=''><em>Not set</em></MenuItem>
          {options.map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
        </TextField>
      )
    }
    if (f.type.startsWith('multi:')) {
      const options = lists[f.type.slice(6)] || []

      return (
        <TextField
          select
          {...common}
          value={values[f.key]}
          SelectProps={{
            multiple: true,
            renderValue: sel => <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{sel.map(s => <Chip key={s} size='small' label={s} />)}</Box>
          }}
          onChange={e => set(f.key, typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)}
        >
          {options.map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
        </TextField>
      )
    }
    if (f.type === 'date') {
      return <TextField {...common} type='date' InputLabelProps={{ shrink: true }} value={values[f.key]} onChange={e => set(f.key, e.target.value)} />
    }
    if (f.type === 'textarea') {
      return <TextField {...common} multiline minRows={2} value={values[f.key]} onChange={e => set(f.key, e.target.value)} />
    }

    return (
      <TextField
        {...common}
        inputMode={f.type === 'amount' ? 'decimal' : undefined}
        value={values[f.key]}
        onChange={e => set(f.key, f.check && f.check !== 'email' ? e.target.value.toUpperCase() : e.target.value)}
      />
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {PROFILE_SECTIONS.map(section => (
        <Card key={section.title}>
          <CardHeader title={section.title} titleTypographyProps={{ variant: 'h6' }} />
          <CardContent>
            <Grid container spacing={4}>
              {section.fields.map(f => (
                <Grid item xs={12} sm={6} md={f.md || 4} key={f.key}>
                  {renderField(f)}
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      ))}

      {canEdit && (
        <Card sx={{ position: 'sticky', bottom: 16, zIndex: 2 }}>
          <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', py: theme => `${theme.spacing(3)} !important` }}>
            <TextField
              size='small'
              label='Reason for change (optional)'
              value={reason}
              onChange={e => setReason(e.target.value)}
              sx={{ flex: 1, minWidth: 240 }}
            />
            <Box sx={{ color: 'text.secondary', fontSize: 14 }}>
              {changed.length ? `${changed.length} field(s) changed` : 'No changes'}
            </Box>
            <Button variant='outlined' color='secondary' disabled={!changed.length || saving} onClick={() => setValues(initial)}>
              Undo
            </Button>
            <Button
              variant='contained'
              disabled={!changed.length || hasErrors || saving}
              onClick={save}
              startIcon={saving ? <CircularProgress size={16} color='inherit' /> : <Icon icon='tabler:device-floppy' />}
            >
              Save profile
            </Button>
          </CardContent>
        </Card>
      )}
    </Box>
  )
}

export default ProfileForm