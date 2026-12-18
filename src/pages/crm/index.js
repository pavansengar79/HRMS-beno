// src/pages/crm/index.js
//
// CRM module home: one seller profile per company, documents expiring
// soon across all profiles, and the AI auto-fill status.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/router'
import { useSelector } from 'react-redux'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import usePermission from 'src/hooks/usePermission'
import { StatusChip, fmtDate } from 'src/views/crm/crmShared'

const NEXT_UP = [
  { icon: 'tabler:list-details', title: 'Catalogue', text: 'Services and products you offer' },
  { icon: 'tabler:building-community', title: 'Customers & contracts', text: 'Clients, work orders and experience' },
  { icon: 'tabler:users', title: 'Inventory', text: 'Manpower and product stock' }
]

const STATUS_COLOR = { Draft: 'default', Active: 'success', Suspended: 'error' }

const CRMHome = () => {
  const router = useRouter()
  const { can } = usePermission()
  const roleSlug = useSelector(state => state.auth?.roleSlug || '')
  const [status, setStatus] = useState(null)
  const [blocked, setBlocked] = useState(null)
  const [companies, setCompanies] = useState(null)
  const [expiring, setExpiring] = useState(null)
  const [creating, setCreating] = useState(null)

  const canRead = can('crm.profile.read')
  const canDocs = can('crm.documents.read')

  const load = useCallback(() => {
    if (canRead) {
      axiosRequest.get('/api/v1/crm/companies').then(res => setCompanies(res?.data || [])).catch(() => setCompanies([]))
    }
    if (canDocs) {
      axiosRequest.get('/api/v1/crm/documents/expiring', { params: { days: 30 } }).then(res => setExpiring(res?.data || [])).catch(() => setExpiring([]))
    }
  }, [canRead, canDocs])

  useEffect(() => {
    axiosRequest
      .get('/api/v1/crm/ai/status')
      .then(res => {
        setStatus(res?.data || null)
        load()
      })
      .catch(err => setBlocked(typeof err === 'string' ? err : err?.message || 'The CRM module is not available for your account.'))
  }, [load])

  const createProfile = async company => {
    setCreating(company.company_id)
    try {
      const res = await axiosRequest.post('/api/v1/crm/profiles', { company_id: company.company_id })
      toast.success(res?.message || 'Profile created')
      router.push(`/crm/profile/${res.data._id}?tab=details`)
    } catch (err) {
      // shown by the global error handler
    } finally {
      setCreating(null)
    }
  }

  if (blocked) {
    return (
      <Alert severity='warning' action={roleSlug === 'org_admin' ? <Button component={Link} href='/pages/pricing' color='inherit' size='small'>See plans</Button> : null}>
        {blocked}
      </Alert>
    )
  }

  return (
    <Grid container spacing={6}>
      <Grid item xs={12}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant='h4'>CRM</Typography>
            <Typography color='text.secondary'>Keep everything you need for tenders and bids in one place.</Typography>
          </Box>
          {status && (
            <Chip
              color={status.ai_enabled ? 'success' : 'default'}
              icon={<Icon icon={status.ai_enabled ? 'tabler:wand' : 'tabler:robot-off'} />}
              label={status.ai_enabled ? 'AI auto-fill on' : 'AI auto-fill off'}
              component={roleSlug === 'org_admin' ? Link : 'div'}
              href={roleSlug === 'org_admin' ? '/settings/ai-integration' : undefined}
              clickable={roleSlug === 'org_admin'}
            />
          )}
        </Box>
      </Grid>

      <Grid item xs={12} lg={8}>
        <Card>
          <CardHeader title='Seller profiles' subheader='One profile per company — identity, registrations, turnover, contacts and documents' />
          {!canRead ? (
            <CardContent><Alert severity='info'>You do not have access to seller profiles. Ask your admin for the “View Seller Profile” permission.</Alert></CardContent>
          ) : companies === null ? (
            <CardContent sx={{ textAlign: 'center' }}><CircularProgress /></CardContent>
          ) : companies.length === 0 ? (
            <CardContent>
              <Alert severity='info' action={can('company.create') ? <Button component={Link} href='/company' color='inherit' size='small'>Add company</Button> : null}>
                Add a company first. Each company gets its own seller profile.
              </Alert>
            </CardContent>
          ) : (
            <Box sx={{ overflowX: 'auto' }}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Company</TableCell>
                    <TableCell>Profile</TableCell>
                    <TableCell align='right'>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {companies.map(c => (
                    <TableRow key={c.company_id} hover>
                      <TableCell>
                        <Typography sx={{ fontWeight: 500 }}>{c.company_name}</Typography>
                        <Typography variant='caption' color='text.secondary'>{c.company_code}</Typography>
                      </TableCell>
                      <TableCell>
                        {c.profile?._id ? (
                          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                            <Chip size='small' variant='outlined' label={c.profile.profile_code} />
                            <Chip size='small' color={STATUS_COLOR[c.profile.profile_status] || 'default'} label={c.profile.profile_status} />
                            {c.profile.record_status === 'Archived' && <Chip size='small' color='error' label='Archived' />}
                          </Box>
                        ) : c.profile?.hidden ? (
                          <Typography variant='body2' color='text.secondary'>Profile exists (not shared with you)</Typography>
                        ) : (
                          <Typography variant='body2' color='text.secondary'>Not created yet</Typography>
                        )}
                      </TableCell>
                      <TableCell align='right'>
                        {c.profile?._id ? (
                          <Button size='small' variant='outlined' component={Link} href={`/crm/profile/${c.profile._id}`} endIcon={<Icon icon='tabler:chevron-right' />}>
                            Open
                          </Button>
                        ) : !c.profile && can('crm.profile.create') ? (
                          <Button
                            size='small'
                            variant='contained'
                            disabled={creating === c.company_id}
                            onClick={() => createProfile(c)}
                            startIcon={creating === c.company_id ? <CircularProgress size={14} color='inherit' /> : <Icon icon='tabler:plus' />}
                          >
                            Create profile
                          </Button>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}
        </Card>
      </Grid>

      <Grid item xs={12} lg={4}>
        <Card sx={{ mb: 6 }}>
          <CardHeader
            title='Expiring documents'
            subheader='Next 30 days and already expired'
            avatar={<Icon icon='tabler:calendar-exclamation' fontSize='1.5rem' />}
          />
          <CardContent sx={{ pt: 0 }}>
            {!canDocs ? (
              <Typography variant='body2' color='text.secondary'>You do not have access to the Doc Library.</Typography>
            ) : expiring === null ? (
              <CircularProgress size={22} />
            ) : expiring.length === 0 ? (
              <Alert severity='success' icon={<Icon icon='tabler:circle-check' />}>Nothing expires in the next 30 days.</Alert>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {expiring.slice(0, 8).map(d => (
                  <Box
                    key={d._id}
                    component={Link}
                    href={`/crm/profile/${d.seller_profile_id}?tab=documents`}
                    sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, textDecoration: 'none', color: 'inherit' }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant='body2' sx={{ fontWeight: 500 }} noWrap>{d.document}</Typography>
                      <Typography variant='caption' color='text.secondary' noWrap display='block'>
                        {d.legal_name} · {fmtDate(d.valid_till)}
                      </Typography>
                    </Box>
                    <Box sx={{ flexShrink: 0 }}><StatusChip status={d.validity_status} days={d.days_to_expiry} /></Box>
                  </Box>
                ))}
                {expiring.length > 8 && <Typography variant='caption' color='text.secondary'>and {expiring.length - 8} more</Typography>}
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader title='Coming next' />
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            {NEXT_UP.map(item => (
              <Box key={item.title} sx={{ display: 'flex', gap: 2 }}>
                <Icon icon={item.icon} fontSize='1.4rem' />
                <Box>
                  <Typography variant='body1' sx={{ fontWeight: 500 }}>{item.title}</Typography>
                  <Typography variant='body2' color='text.secondary'>{item.text}</Typography>
                </Box>
              </Box>
            ))}
          </CardContent>
        </Card>
      </Grid>
    </Grid>
  )
}

export default CRMHome