// src/views/crm/RecordFields.js
//
// Form fields for catalogue items, customers and contracts.
// A field is { key, label, type, md, required, check, options }:
//   text | textarea | date | amount | int | keywords
//   select:<RefList> | ref (options given by the caller)

import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Autocomplete from '@mui/material/Autocomplete'
import { checkField, toDateInput, fmtINR } from './crmShared'

const isEmpty = v => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)

// Record value → form value
export const toForm = (fields, record = {}) =>
  Object.fromEntries(
    fields.map(f => {
      const v = record?.[f.key]
      if (f.type === 'date') return [f.key, toDateInput(v)]
      if (f.type === 'keywords') return [f.key, Array.isArray(v) ? v : []]
      if (f.type === 'ref') return [f.key, v ? String(v) : f.default ?? '']
      if (v === null || v === undefined) return [f.key, f.default ?? '']

      return [f.key, String(v)]
    })
  )

// Errors shown next to the fields (same checks as the server)
export const fieldErrors = (fields, values) =>
  Object.fromEntries(
    fields.map(f => {
      const v = values[f.key]
      if (f.required && isEmpty(v)) return [f.key, 'Required']
      if (isEmpty(v)) return [f.key, '']
      if (f.check) return [f.key, checkField(f.check, v)]
      if (f.type === 'int' && !/^\d[\d,]*$/.test(String(v).trim())) return [f.key, 'Enter a whole number']
      if (f.type === 'phone' && !/^[+0-9][0-9 -]{6,18}$/.test(String(v).trim())) return [f.key, 'Phone number looks wrong']
      if (f.type === 'sac' && !/^[0-9]{4,8}$/.test(String(v).replace(/\s+/g, ''))) return [f.key, '4 to 8 digits']
      if (f.after && values[f.after] && v < values[f.after]) return [f.key, `Cannot be before ${f.afterLabel || 'the start'}`]

      return [f.key, '']
    })
  )

// Only fields that differ from the record (all of them when creating)
export const changedValues = (fields, values, initial, creating) =>
  Object.fromEntries(
    fields
      .filter(f => creating ? !isEmpty(values[f.key]) : JSON.stringify(values[f.key]) !== JSON.stringify(initial[f.key]))
      .map(f => [f.key, values[f.key]])
  )

export const RecordFields = ({ fields, values, errors = {}, lists = {}, onChange, disabled }) => (
  <Grid container spacing={3}>
    {fields.map(f => {
      const common = {
        fullWidth: true,
        size: 'small',
        label: `${f.label}${f.required ? ' *' : ''}`,
        disabled,
        value: values[f.key] ?? '',
        error: Boolean(errors[f.key]),
        helperText: errors[f.key] || (f.type === 'amount' && values[f.key] ? fmtINR(values[f.key]) : f.help || ' ')
      }
      let input
      if (f.type.startsWith('select:') || f.type === 'ref') {
        const options = f.type === 'ref' ? f.options || [] : (lists[f.type.slice(7)] || []).map(o => ({ value: o, label: o }))
        input = (
          <TextField select {...common} onChange={e => onChange(f.key, e.target.value)}>
            {!f.required && <MenuItem value=''><em>Not set</em></MenuItem>}
            {options.map(o => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
          </TextField>
        )
      } else if (f.type === 'keywords') {
        input = (
          <Autocomplete
            multiple
            freeSolo
            size='small'
            disabled={disabled}
            options={[]}
            value={values[f.key] || []}
            onChange={(_, v) => onChange(f.key, v.map(s => String(s).trim()).filter(Boolean))}
            renderTags={(value, getTagProps) => value.map((s, i) => <Chip size='small' label={s} {...getTagProps({ index: i })} key={`${s}-${i}`} />)}
            renderInput={params => <TextField {...params} label={f.label} helperText={f.help || 'Type a word and press Enter'} />}
          />
        )
      } else if (f.type === 'date') {
        input = <TextField {...common} type='date' InputLabelProps={{ shrink: true }} onChange={e => onChange(f.key, e.target.value)} />
      } else if (f.type === 'textarea') {
        input = <TextField {...common} multiline minRows={2} onChange={e => onChange(f.key, e.target.value)} />
      } else {
        input = (
          <TextField
            {...common}
            inputMode={['amount', 'int'].includes(f.type) ? 'decimal' : undefined}
            onChange={e => onChange(f.key, f.check && f.check !== 'email' ? e.target.value.toUpperCase() : e.target.value)}
          />
        )
      }

      return (
        <Grid item xs={12} sm={f.md && f.md > 6 ? 12 : 6} md={f.md || 4} key={f.key}>
          <Box>{input}</Box>
        </Grid>
      )
    })}
  </Grid>
)