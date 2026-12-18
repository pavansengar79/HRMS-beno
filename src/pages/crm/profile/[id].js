// src/pages/crm/profile/[id].js
//
// Seller Company Profile: overview, company details, turnover & contacts,
// Doc Library and change history.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSelector } from 'react-redux'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import usePermission from 'src/hooks/usePermission'
import { selectUserId } from 'src/store/auth/authSlice'
import ProfileForm from 'src/views/crm/ProfileForm'
import { TurnoverCard, ContactsCard } from 'src/views/crm/TurnoverContacts'
import DocLibrary from 'src/views/crm/DocLibrary'
import { AccessCard, HistoryCard } from 'src/views/crm/AccessHistory'
import { fmtINR } from 'src/views/crm/crmShared'

const TABS = [
  { value: 'overview', label: 'Overview', icon: 'tabler:layout-dashboard' },
  { value: 'details', label: 'Company details', icon: 'tabler:id-badge-2' },
  { value: 'finance', label: 'Turnover & contacts', icon: 'tabler:report-money' },
  { value: 'documents', label: 'Doc Library', icon: 'tabler:files' },
  { value: 'history', label: 'History', icon: 'tabler:history' }
]

const STATUS_COLOR = { Draft: 'default', Active: 'success', Suspended: 'error' }
const ADMIN_ROLES = ['org_admin', 'company_admin']

const Stat = ({ label, value, sub, color }) => (
  <Box>
    <Typography variant='body2' color='text.secondary'>{label}</Typography>
    <Typography variant='h5' color={color}>{value}</Typography>
    {sub && <Typography variant='caption' color='text.secondary'>{sub}</Typography>}
  </Box>
)

const SellerProfilePage = () => {
  const router = useRouter()
  const { id } = router.query
  const { can } = usePermission()
  const roleSlug = useSelector(state => state.auth?.roleSlug || '')
  const userId = useSelector(selectUserId)
  const [profile, setProfile] = useState(null)
  const [lists, setLists] = useState({})
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('overview')
  const [statusSaving, setStatusSaving] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    try {
      const res = await axiosRequest.get(`/api/v1/crm/profiles/${id}`)
      setProfile(res?.data || null)
      setError(null)
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Could not open this profile.')
    }
  }, [id])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    axiosRequest.get('/api/v1/crm/ref-lists').then(res => setLists(res?.data?.lists || {})).catch(() => setLists({}))
  }, [])

  useEffect(() => {
    const t = router.query.tab
    if (t && TABS.some(x => x.value === t)) setTab(t)
  }, [router.query.tab])

  const changeTab = value => {
    setTab(value)
    router.replace({ pathname: router.pathname, query: { ...router.query, tab: value } }, undefined, { shallow: true })
  }

  if (error) {
    return (
      <Alert severity='warning' action={<Button component={Link} href='/crm' color='inherit' size='small'>Back to CRM</Button>}>
        {error}
      </Alert>
    )
  }
  if (!profile) return <Box sx={{ p: 10, textAlign: 'center' }}><CircularProgress /></Box>

  const archived = profile.record_status === 'Archived'
  const canEdit = can('crm.profile.update') && !archived
  const isOwner = String(profile.responsible_owner || profile.created_by || '') === String(userId || '')
  const canManage = canEdit && (ADMIN_ROLES.includes(roleSlug) || isOwner)
  const s = profile.summary || {}
  const r = profile.document_readiness || {}

  const setStatus = async value => {
    setStatusSaving(true)
    try {
      const res = await axiosRequest.put(`/api/v1/crm/profiles/${profile._id}`, { profile_status: value })
      toast.success(res?.message || 'Saved')
      setProfile(res?.data)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setStatusSaving(false)
    }
  }

  const toggleArchive = async () => {
    try {
      const res = await axiosRequest.patch(`/api/v1/crm/profiles/${profile._id}/archive`, { archived: !archived })
      toast.success(res?.message || 'Done')
      load()
    } catch (err) {
      // shown by the global error handler
    }
  }

  return (
    <Grid container spacing={6}>
      <Grid item xs={12}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 3, flexWrap: 'wrap' }}>
          <Box>
            <Button component={Link} href='/crm' size='small' startIcon={<Icon icon='tabler:arrow-left' />} sx={{ mb: 2, px: 0 }}>
              CRM Home
            </Button>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant='h4'>{profile.legal_name}</Typography>
              <Chip size='small' label={profile.profile_code} variant='outlined' />
              {archived && <Chip size='small' color='error' label='Archived' />}
            </Box>
            <Typography color='text.secondary'>Seller company profile · version {profile.version_no}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            <TextField
              select
              size='small'
              label='Profile status'
              value={profile.profile_status}
              disabled={!canEdit || statusSaving}
              onChange={e => setStatus(e.target.value)}
              sx={{ minWidth: 150 }}
            >
              {(lists.Profile_Status || ['Draft', 'Active', 'Suspended']).map(v => (
                <MenuItem key={v} value={v}><Chip size='small' color={STATUS_COLOR[v] || 'default'} label={v} /></MenuItem>
              ))}
            </TextField>
            {canManage && (
              <Button variant='outlined' color={archived ? 'primary' : 'secondary'} onClick={toggleArchive} startIcon={<Icon icon={archived ? 'tabler:arrow-back-up' : 'tabler:archive'} />}>
                {archived ? 'Restore' : 'Archive'}
              </Button>
            )}
          </Box>
        </Box>
      </Grid>

      <Grid item xs={12}>
        <Tabs value={tab} onChange={(_, v) => changeTab(v)} variant='scrollable' scrollButtons='auto'>
          {TABS.map(t => (
            <Tab key={t.value} value={t.value} label={t.label} icon={<Icon icon={t.icon} fontSize='1.1rem' />} iconPosition='start' />
          ))}
        </Tabs>
      </Grid>

      {tab === 'overview' && (
        <>
          <Grid item xs={12}>
            <Card>
              <CardContent>
                <Grid container spacing={6}>
                  <Grid item xs={12} md={4}>
                    <Stat label='Profile complete' value={`${s.completion_percent ?? 0}%`} />
                    <LinearProgress variant='determinate' value={s.completion_percent || 0} sx={{ mt: 2, height: 8, borderRadius: 4 }} />
                  </Grid>
                  <Grid item xs={6} md={2}>
                    <Stat label='Avg. turnover (3 FY)' value={fmtINR(s.average_turnover_last3)} sub={s.turnover_years_counted?.join(', ')} />
                  </Grid>
                  <Grid item xs={6} md={2}>
                    <Stat label='Required documents' value={`${r.mandatory_available ?? 0} / ${r.mandatory_total ?? 0}`} sub={r.mandatory_missing ? `${r.mandatory_missing} missing` : 'All on file'} color={r.mandatory_missing ? 'error.main' : 'success.main'} />
                  </Grid>
                  <Grid item xs={6} md={2}>
                    <Stat label='Expiring in 30 days' value={r.expiring ?? 0} color={r.expiring ? 'warning.dark' : undefined} />
                  </Grid>
                  <Grid item xs={6} md={2}>
                    <Stat label='Expired' value={r.expired ?? 0} color={r.expired ? 'error.main' : undefined} />
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          </Grid>
          {(s.missing_contact_roles?.length > 0 || r.mandatory_missing > 0 || r.expired > 0) && (
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {r.expired > 0 && (
                  <Alert severity='error' action={<Button color='inherit' size='small' onClick={() => changeTab('documents')}>Open Doc Library</Button>}>
                    {r.expired} document(s) have expired. Upload the renewed copies.
                  </Alert>
                )}
                {r.mandatory_missing > 0 && (
                  <Alert severity='warning' action={<Button color='inherit' size='small' onClick={() => changeTab('documents')}>See checklist</Button>}>
                    {r.mandatory_missing} required document(s) are not on file yet.
                  </Alert>
                )}
                {s.missing_contact_roles?.length > 0 && (
                  <Alert severity='info' action={<Button color='inherit' size='small' onClick={() => changeTab('finance')}>Add contacts</Button>}>
                    Contacts not added yet: {s.missing_contact_roles.join(', ')}
                  </Alert>
                )}
              </Box>
            </Grid>
          )}
          <Grid item xs={12}>
            <AccessCard record={profile} endpoint={`/api/v1/crm/profiles/${profile._id}`} canManage={canManage} onSaved={setProfile} />
          </Grid>
        </>
      )}

      {tab === 'details' && (
        <Grid item xs={12}>
          <ProfileForm profile={profile} lists={lists} canEdit={canEdit} onSaved={setProfile} />
        </Grid>
      )}

      {tab === 'finance' && (
        <>
          <Grid item xs={12} lg={5}>
            <TurnoverCard profile={profile} lists={lists} canEdit={canEdit} onSaved={setProfile} />
          </Grid>
          <Grid item xs={12} lg={7}>
            <ContactsCard profile={profile} canEdit={canEdit} onSaved={setProfile} />
          </Grid>
        </>
      )}

      {tab === 'documents' && (
        <Grid item xs={12}>
          <DocLibrary
            profile={profile}
            lists={lists}
            canCreate={can('crm.documents.create') && !archived}
            canUpdate={can('crm.documents.update') && !archived}
            canUpdateProfile={canEdit}
            onProfileChanged={load}
          />
        </Grid>
      )}

      {tab === 'history' && (
        <Grid item xs={12}>
          <HistoryCard endpoint={`/api/v1/crm/profiles/${profile._id}/history`} />
        </Grid>
      )}
    </Grid>
  )
}

export default SellerProfilePage