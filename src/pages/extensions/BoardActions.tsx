import React, { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Menu,
  MenuItem,
  ListItemIcon,
  TextField,
  Divider,
  CircularProgress
} from '@mui/material';
import {
  PushPinOutlined,
  PushPinRounded,
  EditOutlined,
  ContentCopyRounded,
  OpenInNewRounded,
  DeleteOutlineRounded,
  LinkRounded,
  LogoutRounded,
  RestoreRounded,
  DeleteForeverOutlined
} from '@mui/icons-material';
import type { Manage, Operation } from './boardLibrary';
import { boardUrl } from './boardLocation';

type Target = {
  id: string;
  name: string;
  pinned?: boolean;
  trashed?: boolean;
  role?: string;
};
export type SelectedBoard = { anchor: HTMLElement; board: Target };
const titles = {
  rename: 'Rename board',
  duplicate: 'Duplicate board',
  trash: 'Move board to Trash?',
  purge: 'Permanently delete board?',
  leave: 'Leave shared board?',
  pin: 'Pin board',
  unpin: 'Unpin board',
  restore: 'Restore board'
};
export default function BoardActions({
  selected,
  local,
  close,
  manage,
  notify,
  reset
}: {
  selected: SelectedBoard;
  local: boolean;
  close: () => void;
  manage: Manage;
  notify: (s: string) => void;
  reset: () => void;
}) {
  const { anchor, board: b } = selected;
  const [op, choose] = useState<Operation>(),
    [name, set] = useState(b.name),
    [pending, busy] = useState<Operation>(),
    [error, warn] = useState('');
  const url = boardUrl(b.id, local);
  const back = () => {
    close();
    if (anchor.isConnected) anchor.focus();
  };
  async function run(action: Operation) {
    if (pending) return;
    busy(action);
    warn('');
    try {
      await manage(b.id, action, name.trim());
      if (action === 'duplicate' || action === 'restore' || action === 'rename')
        reset();
      back();
    } catch (e) {
      const message =
        e instanceof Error && e.message.startsWith('The copy')
          ? e.message
          : 'Could not update this board. Refresh and try again.';
      if (op) warn(message);
      else {
        notify(message);
        back();
      }
    } finally {
      busy(undefined);
    }
  }
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(url, location.origin).href);
      notify(
        local
          ? 'Link copied. Opens in this browser only.'
          : 'Link copied. Access stays private.'
      );
    } catch {
      notify('Could not copy. Allow clipboard access and try again.');
    }
    back();
  }
  const item = (
    text: string,
    icon: React.ReactNode,
    click: () => void,
    danger = false
  ) => (
    <MenuItem
      disabled={!!pending}
      sx={{
        gap: 1.2,
        borderRadius: 1.5,
        fontSize: 14,
        minHeight: 42,
        py: 1,
        color: danger ? 'error.main' : 'text.primary',
        '& .MuiListItemIcon-root': {
          minWidth: 20,
          color: danger ? 'inherit' : 'text.secondary'
        }
      }}
      onClick={click}
    >
      <ListItemIcon>
        {pending && titles[pending] === text ? (
          <CircularProgress size={16} />
        ) : (
          icon
        )}
      </ListItemIcon>
      {text}
    </MenuItem>
  );
  const input = op === 'rename' || op === 'duplicate';
  return (
    <>
      <Menu
        open={!op}
        anchorEl={anchor}
        onClose={() => !pending && close()}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        PaperProps={{
          sx: {
            width: 228,
            borderRadius: 3,
            border: 1,
            borderColor: 'divider',
            boxShadow: '0 6px 24px #12172b21,0 2px 7px #12172b0d',
            mt: 0.5
          }
        }}
        MenuListProps={{
          'aria-label': 'Manage ' + b.name,
          sx: { p: 0.75, '& svg': { fontSize: 19 } }
        }}
      >
        {b.trashed
          ? [
              <MenuItem
                key="restore"
                disabled={!!pending}
                onClick={() => run('restore')}
              >
                <ListItemIcon>
                  <RestoreRounded />
                </ListItemIcon>
                Restore board
              </MenuItem>,
              <MenuItem
                key="purge"
                disabled={!!pending}
                sx={{ color: 'error.main' }}
                onClick={() => choose('purge')}
              >
                <ListItemIcon sx={{ color: 'inherit' }}>
                  <DeleteForeverOutlined />
                </ListItemIcon>
                Delete forever
              </MenuItem>
            ]
          : null}
        {!b.trashed &&
          item('Open in new tab', <OpenInNewRounded />, () => {
            window.open(url, '_blank', 'noopener');
            close();
          })}
        {!b.trashed && item('Copy board link', <LinkRounded />, copyLink)}
        {!b.trashed && <Divider />}
        {b.role &&
          item('Leave board', <LogoutRounded />, () => choose('leave'), true)}
        {!b.trashed &&
          !b.role &&
          item(
            b.pinned ? 'Unpin board' : 'Pin board',
            b.pinned ? <PushPinRounded /> : <PushPinOutlined />,
            () => run(b.pinned ? 'unpin' : 'pin')
          )}
        {!b.trashed &&
          !b.role &&
          item('Rename', <EditOutlined />, () => choose('rename'))}
        {!b.trashed &&
          !b.role &&
          item('Duplicate', <ContentCopyRounded />, () => {
            set(b.name.slice(0, 41).trimEnd() + ' (copy)');
            choose('duplicate');
          })}
        {!b.trashed && !b.role && b.id !== 'inbox' && <Divider />}
        {!b.trashed &&
          !b.role &&
          b.id !== 'inbox' &&
          item(
            'Move to Trash',
            <DeleteOutlineRounded />,
            () => choose('trash'),
            true
          )}
      </Menu>
      {op && (
        <Dialog
          open
          onClose={() => !pending && back()}
          maxWidth="xs"
          fullWidth
          PaperProps={{ sx: { borderRadius: 4 } }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pending && (!input || name.trim())) void run(op);
            }}
          >
            <DialogTitle sx={{ fontSize: 19, fontWeight: 650, pb: 1 }}>
              {titles[op]}
            </DialogTitle>
            <DialogContent
              sx={{
                fontSize: 14,
                lineHeight: 1.6,
                color: 'text.secondary',
                overflowWrap: 'anywhere'
              }}
            >
              {input && (
                <TextField
                  autoFocus
                  fullWidth
                  label="Board name"
                  size="small"
                  margin="normal"
                  value={name}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => set(e.target.value)}
                  inputProps={{ maxLength: 48 }}
                />
              )}
              {op === 'duplicate' &&
                'Copies notes, drawings, layout and files available on this device. Sharing, reminders and linked tasks stay with the original.'}
              {op === 'trash' && (
                <>
                  You can restore <strong>{b.name}</strong> from Boards trash.
                  Notes stay in your library. Board access and shared links will
                  be revoked.
                </>
              )}
              {op === 'purge' && (
                <>
                  This permanently removes <strong>{b.name}</strong>, its
                  layout, drawings and board files on this device. Your notes
                  stay in Desk. This cannot be undone.
                </>
              )}
              {op === 'leave' && (
                <>
                  Remove <strong>{b.name}</strong> from your workspace.
                  Youâ€™ll need an invitation to rejoin.
                </>
              )}
              {error && <p role="alert">{error}</p>}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
              <Button disabled={!!pending} onClick={back}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="contained"
                color={input ? 'primary' : 'error'}
                disabled={!!pending || (input && !name.trim())}
                startIcon={pending ? <CircularProgress size={15} /> : undefined}
              >
                {op === 'rename'
                  ? 'Save'
                  : op === 'duplicate'
                    ? 'Duplicate'
                    : op === 'purge'
                      ? 'Delete forever'
                      : op === 'leave'
                        ? 'Leave board'
                        : 'Move to Trash'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>
      )}
    </>
  );
}
