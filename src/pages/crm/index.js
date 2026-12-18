// src/pages/crm/index.js
//
// CRM module home (Phase 0): AI status and a document reader to try
// automatic form filling. Seller profile, Doc Library and the other
// screens are added here in the next phases.

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSelector } from 'react-redux'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import toast from 'react-hot-toast'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import DocumentReader from 'src/views/crm/DocumentReader'

const NEXT_UP = [
  { icon: 'tabler:id-badge-2', title: 'Seller profile', text: 'Identity, tax, licences, bank and EMD details' },
  { icon: 'tabler:files', title: 'Doc Library', text: 'All bid documents with expiry alerts' },
  { icon: 'tabler:list-details', title: 'Catalogue', text: 'Services and products you offer' },
  { icon: 'tabler:building-community', title: 'Customers & contracts', text: 'Clients, work orders and experience' },
  { icon: 'tabler:users', title: 'Inventory', text: 'Manpower and product stock' }
]

const CRMHome = () => {
  const roleSlug = useSelector(state => state.auth?.roleSlug || '')
  const [status, setStatus] = useState(null)
  const [blocked, setBlocked] = useState(null)
  const [lastRead, setLastRead] = useState(null)

  useEffect(() => {
    axiosRequest
      .get('/api/v1/crm/ai/status')
      .then(res => setStatus(res?.data || null))
      .catch(err => setBlocked(err?.response?.data?.message || 'The CRM module is not available for your account.'))
  }, [])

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

      <Grid item xs={12} md={8}>
        <Card>
          <CardHeader title='Read a document' subheader='Upload a GST certificate, PAN, incorporation certificate, work order… and check the values it finds.' />
          <CardContent>
            <DocumentReader
              confirmLabel='Keep these values'
              onConfirm={data => {
                setLastRead(data)
                toast.success('Values ready. Saving them to your seller profile comes in the next update.')
              }}
            />
          </CardContent>
        </Card>
        {lastRead && (
          <Card sx={{ mt: 6 }}>
            <CardHeader title='Last reviewed values' subheader={lastRead.doc_type} />
            <CardContent>
              {Object.entries(lastRead.values).map(([k, v]) => (
                <Typography key={k} variant='body2'><strong>{k}</strong>: {v}</Typography>
              ))}
            </CardContent>
          </Card>
        )}
      </Grid>

      <Grid item xs={12} md={4}>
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