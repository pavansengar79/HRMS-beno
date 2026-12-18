// src/views/crm/DocumentReader.js
//
// Upload a document → read it with AI → review and correct the values →
// "Use these values". Works without AI too: the user then fills fields by hand.
// Reused by CRM screens (seller profile, doc library, contracts).
//
// Props:
//   defaultDocType  optional doc type key (e.g. "gst_certificate")
//   onConfirm({ doc_type, values, fields, file })  called with reviewed values
//   confirmLabel    button text (default "Use these values")

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import Box from '@mui/material/Box'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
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

const AI_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
const MAX_MB = 10

const valueToText = v => {
  if (v === null || v === undefined) return ''
  if (Array.isArray(v)) return v.map(r => `${r.financial_year}: ${r.turnover_inr}`).join('\n')

  return String(v)
}

const StatusChip = ({ field }) => {
  if (field.value === null || field.value === '') return <Chip size='small' label='Not found' variant='outlined' />
  if (!field.valid) return (
    <Tooltip title={field.message || 'Please check'}>
      <Chip size='small' color='error' label='Check' icon={<Icon icon='tabler:alert-triangle' />} />
    </Tooltip>
  )
  if (field.needs_review) return (
    <Tooltip title='AI was not fully sure — please check'>
      <Chip size='small' color='warning' label={field.confidence !== null ? `${Math.round(field.confidence * 100)}%` : 'Check'} />
    </Tooltip>
  )

  return <Chip size='small' color='success' label={field.confidence !== null ? `${Math.round(field.confidence * 100)}%` : 'OK'} />
}

const DocumentReader = ({ defaultDocType = '', onConfirm, confirmLabel = 'Use these values' }) => {
  const roleSlug = useSelector(state => state.auth?.roleSlug || '')
  const inputRef = useRef(null)
  const [aiStatus, setAiStatus] = useState(null)
  const [docTypes, setDocTypes] = useState([])
  const [docType, setDocType] = useState(defaultDocType)
  const [file, setFile] = useState(null)
  const [reading, setReading] = useState(false)
  const [result, setResult] = useState(null)
  const [values, setValues] = useState({})

  useEffect(() => {
    axiosRequest.get('/api/v1/crm/ai/status').then(res => setAiStatus(res?.data || null)).catch(() => setAiStatus(null))
    axiosRequest.get('/api/v1/crm/ai/doc-types').then(res => setDocTypes(res?.data || [])).catch(() => setDocTypes([]))
  }, [])

  const pickFile = e => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_MB * 1024 * 1024) {
      toast.error(`File is too large. Maximum size is ${MAX_MB} MB`)

      return
    }
    setFile(f)
    setResult(null)
    setValues({})
  }

  const manualFields = () => {
    const type = docTypes.find(t => t.key === (docType || 'other'))

    return (type?.fields || []).map(f => ({ ...f, value: null, valid: true, confidence: null, needs_review: false }))
  }

  const read = async () => {
    if (!file) return
    setReading(true)
    try {
      const form = new FormData()
      form.append('file', file)
      if (docType) form.append('doc_type', docType)
      const res = await axiosRequest.post('/api/v1/crm/ai/extract', form, { headers: { 'Content-Type': 'multipart/form-data' } })
      const data = res?.data || {}
      if (data.ok) {
        setResult(data)
        setValues(Object.fromEntries(data.fields.map(f => [f.key, valueToText(f.value)])))
        toast.success(res.message || 'Document read — please review')
      } else {
        // AI off, limit reached or unreadable → manual entry with the same form
        const fields = manualFields()
        setResult({ ok: false, message: data.message, doc_type: docType || 'other', fields, warnings: [] })
        setValues(Object.fromEntries(fields.map(f => [f.key, ''])))
      }
    } catch (err) {
      // API errors are shown by the global error handler
    } finally {
      setReading(false)
    }
  }

  const confirm = () => {
    if (!result) return
    const cleaned = Object.fromEntries(Object.entries(values).filter(([, v]) => String(v).trim() !== ''))
    const type = docTypes.find(t => t.key === result.doc_type)
    if (onConfirm) onConfirm({
      doc_type: result.doc_type,
      doc_type_label: result.doc_type_label || type?.label || '',
      category: result.category || type?.category || '',
      values: cleaned,
      fields: result.fields,
      file
    })
  }

  const aiOn = aiStatus?.ai_enabled === true
  const aiCanRead = file && AI_TYPES.includes(file.type)
  const shownFields = (result?.fields || []).filter(f => f.type !== 'turnover_list' || values[f.key])

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {aiStatus && !aiOn && (
        <Alert severity='info' icon={<Icon icon='tabler:robot-off' />}>
          {aiStatus.message || 'AI auto-fill is off. You can still upload the file and fill the fields yourself.'}
          {roleSlug === 'org_admin' && (
            <Box component='span' sx={{ ml: 1 }}>
              <Link href='/settings/ai-integration'>Open AI settings</Link>
            </Box>
          )}
        </Alert>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
        <TextField select size='small' label='Document type' value={docType} onChange={e => setDocType(e.target.value)} sx={{ minWidth: 260 }}>
          <MenuItem value=''>Detect automatically</MenuItem>
          {docTypes.map(t => <MenuItem key={t.key} value={t.key}>{t.label}</MenuItem>)}
        </TextField>
        <input ref={inputRef} type='file' hidden accept='.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx' onChange={pickFile} />
        <Button variant='outlined' startIcon={<Icon icon='tabler:upload' />} onClick={() => inputRef.current?.click()}>
          {file ? 'Change file' : 'Choose file'}
        </Button>
        {file && <Typography variant='body2' color='text.secondary'>{file.name} · {(file.size / 1024).toFixed(0)} KB</Typography>}
        <Button
          variant='contained'
          disabled={!file || reading}
          onClick={read}
          startIcon={reading ? <CircularProgress size={16} color='inherit' /> : <Icon icon={aiOn && aiCanRead ? 'tabler:wand' : 'tabler:forms'} />}
        >
          {reading ? 'Reading…' : aiOn && aiCanRead ? 'Read with AI' : 'Fill manually'}
        </Button>
      </Box>

      {result && (
        <>
          {result.ok ? (
            <Alert severity='success' icon={<Icon icon='tabler:wand' />}>
              Detected <strong>{result.doc_type_label}</strong>
              {result.confidence !== null && ` (${Math.round(result.confidence * 100)}% sure)`} — {result.filled_count} field(s) filled. Please check every value before using it.
            </Alert>
          ) : (
            <Alert severity='warning'>{result.message || 'Please fill the fields manually.'}</Alert>
          )}
          {(result.warnings || []).map((w, i) => <Alert key={i} severity='warning' variant='outlined'>{w.message}</Alert>)}

          <Table size='small'>
            <TableHead>
              <TableRow>
                <TableCell width='30%'>Field</TableCell>
                <TableCell>Value</TableCell>
                <TableCell width={110}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shownFields.map(f => (
                <TableRow key={f.key}>
                  <TableCell>{f.label}</TableCell>
                  <TableCell>
                    <TextField
                      fullWidth
                      size='small'
                      multiline={f.type === 'turnover_list'}
                      type={f.type === 'date' ? 'date' : 'text'}
                      InputLabelProps={f.type === 'date' ? { shrink: true } : undefined}
                      value={values[f.key] ?? ''}
                      onChange={e => setValues(v => ({ ...v, [f.key]: e.target.value }))}
                      error={Boolean(result.ok && f.value !== null && !f.valid)}
                      helperText={result.ok && !f.valid ? f.message : ''}
                    />
                  </TableCell>
                  <TableCell>{result.ok ? <StatusChip field={f} /> : null}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button variant='outlined' color='secondary' onClick={() => { setResult(null); setValues({}) }}>Discard</Button>
            <Button variant='contained' onClick={confirm} startIcon={<Icon icon='tabler:check' />}>{confirmLabel}</Button>
          </Box>
        </>
      )}
    </Box>
  )
}

export default DocumentReader