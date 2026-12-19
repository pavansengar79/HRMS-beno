// src/views/crm/ContractDetail.js
//
// One contract: its details and the documents that prove it
// (work order, completion certificate …), with "add document".

import { useCallback, useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Grid from '@mui/material/Grid'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import Icon from 'src/@core/components/icon'
import axiosRequest from 'src/utils/AxiosInterceptor'
import { DocumentDialog } from './DocLibrary'
import { CONTRACT_STATUS_COLOR } from './RecordsTab'
import { StatusChip, fmtDate, fmtINR } from './crmShared'

const Item = ({ label, value, md = 3 }) => (
  <Grid item xs={6} md={md}>
    <Typography variant='caption' color='text.secondary'>{label}</Typography>
    <Typography variant='body2' sx={{ fontWeight: 500, whiteSpace: 'pre-wrap' }}>{value || '—'}</Typography>
  </Grid>
)

const ContractDetail = ({ contractId, profileId, lists, canAddDocument, onClose, onChanged }) => {
  const [c, setC] = useState(null)
  const [adding, setAdding] = useState(false)
  const docPrefill = useMemo(
    () => ({ category: 'Experience', document: 'Completion certificate', checklist_key: 'work_orders', reference_no: c?.work_order_no || '' }),
    [c?.work_order_no]
  )

  const load = useCallback(async () => {
    if (!contractId) return
    try {
      const res = await axiosRequest.get(`/api/v1/crm/contracts/${contractId}`)
      setC(res?.data || null)
    } catch (err) {
      setC(null)
    }
  }, [contractId])

  useEffect(() => {
    setC(null)
    load()
  }, [load])

  return (
    <Dialog open={Boolean(contractId)} onClose={onClose} maxWidth='md' fullWidth>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: 1 }}>
          {c ? `${c.contract_code}${c.work_order_no ? ` · ${c.work_order_no}` : ''}` : 'Contract'}
        </Box>
        {c && <Chip size='small' color={CONTRACT_STATUS_COLOR[c.status] || 'default'} label={c.status} />}
        <IconButton aria-label='Close' onClick={onClose}><Icon icon='tabler:x' /></IconButton>
      </DialogTitle>
      <DialogContent>
        {!c ? (
          <Box sx={{ p: 6, textAlign: 'center' }}><CircularProgress /></Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <Grid container spacing={3}>
              <Item label='Customer' value={c.customer_name} md={6} />
              <Item label='Catalogue item' value={c.item_name} md={6} />
              <Item label='Category' value={c.project_category} />
              <Item label='Year' value={c.year} />
              <Item label='Location' value={c.location} md={6} />
              <Item label='Start' value={fmtDate(c.start_date)} />
              <Item label='End' value={c.end_date ? fmtDate(c.end_date) : 'Ongoing'} />
              <Item label='Duration' value={c.duration_months ? `${c.duration_months} months` : null} />
              <Item label='Team size' value={c.delivery_scope_persons ? `${c.delivery_scope_persons} persons` : null} />
              <Item label='Contract value' value={c.contract_value_inr ? fmtINR(c.contract_value_inr) : null} />
              <Item label='Delivered value' value={c.delivered_value_inr ? fmtINR(c.delivered_value_inr) : null} />
              <Item label='Scope of work' value={c.work_specifications} md={12} />
            </Grid>

            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Typography variant='h6' sx={{ flex: 1 }}>Documents</Typography>
                {canAddDocument && (
                  <Button size='small' variant='outlined' startIcon={<Icon icon='tabler:upload' />} onClick={() => setAdding(true)}>
                    Add document
                  </Button>
                )}
              </Box>
              {c.documents.length === 0 ? (
                <Alert severity='warning' variant='outlined'>No work order or completion certificate yet. Tenders usually ask for them as proof.</Alert>
              ) : (
                <Table size='small'>
                  <TableBody>
                    {c.documents.map(d => (
                      <TableRow key={d._id}>
                        <TableCell>
                          <Typography variant='body2' sx={{ fontWeight: 500 }}>{d.document}</Typography>
                          <Typography variant='caption' color='text.secondary'>{d.doc_code}{d.reference_no ? ` · ${d.reference_no}` : ''}</Typography>
                        </TableCell>
                        <TableCell><StatusChip status={d.validity_status} days={d.days_to_expiry} /></TableCell>
                        <TableCell align='right'>
                          {d.file?.url && (
                            <IconButton size='small' component={Link} href={d.file.url} target='_blank' rel='noopener noreferrer' aria-label='Open file'>
                              <Icon icon='tabler:file-download' fontSize='1.1rem' />
                            </IconButton>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Box>
          </Box>
        )}
      </DialogContent>

      <DocumentDialog
        open={adding}
        profileId={profileId}
        contractId={contractId}
        initial={docPrefill}
        lists={lists}
        onClose={() => setAdding(false)}
        onSaved={() => { setAdding(false); load(); onChanged?.() }}
      />
    </Dialog>
  )
}

export default ContractDetail