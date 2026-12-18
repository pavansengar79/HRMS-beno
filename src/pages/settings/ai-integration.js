// src/pages/settings/ai-integration.js
//
// Org Admin: connect the organisation's own AI key (Gemini or OpenAI) for
// automatic form filling from uploaded documents. The key is stored
// encrypted on the server and only its last 4 characters are shown.

import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'

const PROVIDERS = [
  { value: 'gemini', label: 'Google Gemini', keyHint: 'Starts with AIza… — create at aistudio.google.com' },
  { value: 'openai', label: 'OpenAI', keyHint: 'Starts with sk-… — create at platform.openai.com' }
]

const AiIntegrationPage = () => {
  const roleSlug = useSelector(state => state.auth?.roleSlug || '')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [settings, setSettings] = useState(null)
  const [provider, setProvider] = useState('gemini')
  const [model, setModel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [limit, setLimit] = useState(500)
  const [consent, setConsent] = useState(false)
  const [testResult, setTestResult] = useState(null)

  const apply = data => {
    setSettings(data)
    setProvider(data.provider)
    setModel(data.model || '')
    setLimit(data.monthly_limit)
    setConsent(data.consent_accepted)
  }

  useEffect(() => {
    if (roleSlug !== 'org_admin') {
      setLoading(false)

      return
    }
    axiosRequest
      .get('/api/v1/ai-settings')
      .then(res => apply(res.data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [roleSlug])

  const save = async (extra = {}) => {
    setSaving(true)
    try {
      const body = { provider, model, monthly_limit: Number(limit), consent_accepted: consent, ...extra }
      if (apiKey.trim()) body.api_key = apiKey.trim()
      const res = await axiosRequest.put('/api/v1/ai-settings', body)
      apply(res.data)
      setApiKey('')
      toast.success(res.message || 'Saved')
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  const test = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const body = apiKey.trim() ? { provider, model, api_key: apiKey.trim() } : {}
      const res = await axiosRequest.post('/api/v1/ai-settings/test', body)
      setTestResult(res.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setTesting(false)
    }
  }

  const removeKey = async () => {
    setSaving(true)
    try {
      const res = await axiosRequest.delete('/api/v1/ai-settings/key')
      apply(res.data)
      setTestResult(null)
      toast.success(res.message || 'Key removed')
    } catch (err) {
      // shown by the global error handler
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}><CircularProgress /></Box>
  if (roleSlug !== 'org_admin') return <Alert severity='warning'>Only the Org Admin can change AI settings.</Alert>
  if (!settings) return <Alert severity='error'>AI settings could not be loaded.</Alert>

  const providerInfo = PROVIDERS.find(p => p.value === provider)
  const canTurnOn = (settings.has_key || settings.platform_ai_available) && consent

  return (
    <Grid container spacing={6}>
      <Grid item xs={12} md={8}>
        <Card>
          <CardHeader
            title='AI Integration'
            subheader='Read uploaded documents with AI and fill forms automatically. Without AI, all forms can still be filled by hand.'
            action={<Chip color={settings.enabled ? 'success' : 'default'} label={settings.enabled ? 'AI on' : 'AI off'} />}
          />
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={settings.enabled}
                  disabled={saving || (!settings.enabled && !canTurnOn)}
                  onChange={e => save({ enabled: e.target.checked })}
                />
              }
              label={settings.enabled ? 'AI auto-fill is on' : 'Turn on AI auto-fill'}
            />

            <Grid container spacing={4}>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth label='Provider' value={provider} onChange={e => setProvider(e.target.value)}>
                  {PROVIDERS.map(p => <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  fullWidth
                  label='Model (optional)'
                  value={model}
                  placeholder={settings.default_models?.[provider]}
                  helperText={`Leave empty to use ${settings.default_models?.[provider] || 'the default'}`}
                  onChange={e => setModel(e.target.value)}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  type='password'
                  autoComplete='new-password'
                  label={settings.has_key ? `Saved key ••••${settings.key_last4} — type a new key to replace` : 'API key'}
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  helperText={providerInfo?.keyHint}
                />
              </Grid>
            </Grid>

            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
              <Button variant='outlined' onClick={test} disabled={testing || (!apiKey.trim() && !settings.has_key)}
                startIcon={testing ? <CircularProgress size={16} /> : <Icon icon='tabler:plug-connected' />}>
                Test connection
              </Button>
              {settings.has_key && (
                <Button color='error' variant='text' onClick={removeKey} disabled={saving} startIcon={<Icon icon='tabler:trash' />}>
                  Remove key
                </Button>
              )}
              {testResult && (
                <Chip color={testResult.ok ? 'success' : 'error'} icon={<Icon icon={testResult.ok ? 'tabler:check' : 'tabler:x'} />} label={testResult.message} />
              )}
            </Box>

            <Divider />

            <TextField
              type='number'
              label='Monthly limit (documents)'
              value={limit}
              onChange={e => setLimit(e.target.value)}
              inputProps={{ min: 0, max: 10000 }}
              helperText={`Used this month: ${settings.usage?.count || 0}. AI stops at this number so the bill stays under control.`}
              sx={{ maxWidth: 320 }}
            />

            <FormControlLabel
              control={<Checkbox checked={consent} onChange={e => setConsent(e.target.checked)} />}
              label='I understand that uploaded documents are sent to the selected AI provider to read them.'
            />

            <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button variant='contained' onClick={() => save()} disabled={saving}
                startIcon={saving ? <CircularProgress size={16} color='inherit' /> : <Icon icon='tabler:device-floppy' />}>
                Save settings
              </Button>
            </Box>
          </CardContent>
        </Card>
      </Grid>

      <Grid item xs={12} md={4}>
        <Card>
          <CardHeader title='How it works' />
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant='body2'>1. Add your own Gemini or OpenAI key and test it.</Typography>
            <Typography variant='body2'>2. Accept the note and turn AI on.</Typography>
            <Typography variant='body2'>3. Upload a GST certificate, PAN, work order and more — the fields fill in for you to check.</Typography>
            <Alert severity='info' icon={<Icon icon='tabler:lock' />}>
              Your key is stored encrypted. It is never shown again — only its last 4 characters. AI charges are billed by your provider.
            </Alert>
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  )
}

export default AiIntegrationPage