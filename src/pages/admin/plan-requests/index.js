// src/pages/admin/plan-requests/index.js
// Super Admin: review customers' plan change requests (approve applies the plan at once).
import { useState, useEffect, useCallback } from 'react'
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  CircularProgress,
  IconButton,
  Tooltip,
  Tabs,
  Tab,
  Alert
} from '@mui/material'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import toast from 'react-hot-toast'

const STATUS_COLORS = {
  Pending: { bg: '#FFF7ED', color: '#EA580C' },
  Approved: { bg: '#ECFDF5', color: '#059669' },
  Rejected: { bg: '#FEF2F2', color: '#DC2626' },
  Cancelled: { bg: '#F3F4F6', color: '#6B7280' }
}

const formatDate = date =>
  date
    ? new Date(date).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    : '-'

export default function PlanRequestsPage() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('Pending')
  const [selected, setSelected] = useState(null) // { ...request, action: 'approve' | 'reject' }
  const [note, setNote] = useState('')
  const [processing, setProcessing] = useState(false)

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true)
      const res = await axiosRequest.get(`/api/v1/subscriptions/plan-change/requests?status=${activeTab}`)
      const list = res?.data || res
      setRequests(Array.isArray(list) ? list : [])
    } catch (err) {
      console.error('Failed to load plan change requests:', err)
    } finally {
      setLoading(false)
    }
  }, [activeTab])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const openReview = (request, action) => {
    setSelected({ ...request, action })
    setNote('')
  }

  const closeReview = () => {
    if (processing) return
    setSelected(null)
    setNote('')
  }

  const confirmReview = async () => {
    if (!selected) return
    try {
      setProcessing(true)
      await axiosRequest.patch(`/api/v1/subscriptions/plan-change/requests/${selected._id}/${selected.action}`, {
        note: note.trim()
      })
      toast.success(
        selected.action === 'approve'
          ? `Approved — ${selected.org_id?.name || 'organisation'} is now on ${selected.requested_plan_name}`
          : 'Request rejected'
      )
      setSelected(null)
      setNote('')
      await loadRequests()
    } catch (err) {
      // The API message (for example a seat-limit reason) is shown by the global error handler
      console.warn('Review failed:', err)
    } finally {
      setProcessing(false)
    }
  }

  return (
    <Box sx={{ p: 5 }}>
      <Box sx={{ mb: 6 }}>
        <Typography variant='h4' fontWeight={700} sx={{ mb: 2 }}>
          Plan Change Requests
        </Typography>
        <Typography variant='body2' color='text.secondary'>
          Customers ask to upgrade or downgrade here. Approving applies the new plan immediately; a downgrade is
          blocked if the organisation has more employees or companies than the new plan allows.
        </Typography>
      </Box>

      <Card>
        <Tabs value={activeTab} onChange={(e, v) => setActiveTab(v)} sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tab label='Pending' value='Pending' />
          <Tab label='Approved' value='Approved' />
          <Tab label='Rejected' value='Rejected' />
          <Tab label='Cancelled' value='Cancelled' />
        </Tabs>

        <CardContent>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : requests.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 8 }}>
              <Icon icon='tabler:inbox' fontSize={48} />
              <Typography variant='body2' color='text.secondary' sx={{ mt: 2 }}>
                No {activeTab.toLowerCase()} requests
              </Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Organisation</TableCell>
                    <TableCell>Change</TableCell>
                    <TableCell>Requested by</TableCell>
                    <TableCell>Reason</TableCell>
                    <TableCell>Submitted</TableCell>
                    <TableCell align='right'>{activeTab === 'Pending' ? 'Actions' : 'Status'}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {requests.map(req => (
                    <TableRow key={req._id} hover>
                      <TableCell>
                        <Typography variant='body2' fontWeight={600}>
                          {req.org_id?.name || 'N/A'}
                        </Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {req.org_id?.contact_email || req.org_id?.slug}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography variant='body2'>{req.current_plan_name || '—'}</Typography>
                          <Icon icon='tabler:arrow-right' fontSize='1rem' />
                          <Typography variant='body2' fontWeight={600}>
                            {req.requested_plan_name}
                          </Typography>
                          <Chip
                            label={req.direction}
                            size='small'
                            color={req.direction === 'downgrade' ? 'warning' : 'success'}
                            variant='outlined'
                          />
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant='body2'>{req.requested_by?.name || '—'}</Typography>
                        <Typography variant='caption' color='text.secondary'>
                          {req.requested_by?.email || req.requested_by_email}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant='body2' sx={{ maxWidth: 220 }}>
                          {req.reason || '-'}
                        </Typography>
                        {req.review_note && (
                          <Typography variant='caption' color='text.secondary' sx={{ display: 'block' }}>
                            Note: {req.review_note}
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>
                        <Typography variant='caption' color='text.secondary'>
                          {formatDate(req.requested_at)}
                        </Typography>
                      </TableCell>
                      <TableCell align='right'>
                        {req.status === 'Pending' ? (
                          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                            <Tooltip title='Approve'>
                              <IconButton size='small' color='success' onClick={() => openReview(req, 'approve')}>
                                <Icon icon='tabler:check' />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title='Reject'>
                              <IconButton size='small' color='error' onClick={() => openReview(req, 'reject')}>
                                <Icon icon='tabler:x' />
                              </IconButton>
                            </Tooltip>
                          </Box>
                        ) : (
                          <Chip
                            label={req.status}
                            size='small'
                            sx={{
                              bgcolor: STATUS_COLORS[req.status]?.bg,
                              color: STATUS_COLORS[req.status]?.color,
                              fontWeight: 700
                            }}
                          />
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!selected} onClose={closeReview} maxWidth='xs' fullWidth>
        <DialogTitle>{selected?.action === 'approve' ? 'Approve plan change' : 'Reject plan change'}</DialogTitle>
        <DialogContent>
          <Box sx={{ mb: 3 }}>
            <Typography variant='subtitle2' color='text.secondary'>
              Organisation
            </Typography>
            <Typography variant='body1'>{selected?.org_id?.name}</Typography>
          </Box>
          <Box sx={{ mb: 3 }}>
            <Typography variant='subtitle2' color='text.secondary'>
              Change
            </Typography>
            <Typography variant='body1'>
              {selected?.current_plan_name || '—'} → {selected?.requested_plan_name} ({selected?.direction})
            </Typography>
          </Box>
          {selected?.reason && (
            <Box sx={{ mb: 3 }}>
              <Typography variant='subtitle2' color='text.secondary'>
                Reason
              </Typography>
              <Typography variant='body2'>{selected.reason}</Typography>
            </Box>
          )}
          {selected?.action === 'approve' && (
            <Alert severity='info' sx={{ mb: 3 }}>
              The new plan is applied immediately. Modules not in the new plan are switched off; no data is deleted.
              Users see the change after they sign in again.
            </Alert>
          )}
          <TextField
            label='Note (optional)'
            value={note}
            onChange={e => setNote(e.target.value.slice(0, 500))}
            fullWidth
            multiline
            rows={3}
          />
        </DialogContent>
        <DialogActions sx={{ px: 5, pb: 4 }}>
          <Button onClick={closeReview} disabled={processing} variant='outlined'>
            Cancel
          </Button>
          <Button
            onClick={confirmReview}
            variant='contained'
            color={selected?.action === 'approve' ? 'success' : 'error'}
            disabled={processing}
            startIcon={processing ? <CircularProgress size={16} /> : null}
          >
            {processing ? 'Processing...' : selected?.action === 'approve' ? 'Approve' : 'Reject'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}