import { Box, Button, Stack, Checkbox, Typography } from '@mui/material';
export function Columns({
  columns,
  order,
  set
}: {
  columns: string[];
  order: string[];
  set: (a: string[]) => void;
}) {
  const shown = [...order, ...columns.filter((h) => !order.includes(h))];
  function move(index: number, delta: number) {
    const list = order.slice();
    list.splice(index + delta, 0, ...list.splice(index, 1));
    set(list);
  }
  return (
    <Box component="details">
      <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
        Export columns · {order.length} of {columns.length}
      </Box>
      <Typography variant="caption">
        Choose and reorder columns for this download. The source stays intact.
      </Typography>
      <Stack spacing={0.5} sx={{ maxHeight: 300, overflow: 'auto' }}>
        {shown.map((h, i) => (
          <Stack direction="row" alignItems="center" key={h}>
            <Checkbox
              inputProps={{ 'aria-label': 'Export ' + h }}
              checked={order.includes(h)}
              onChange={(e) =>
                set(
                  e.target.checked
                    ? [...order, h]
                    : order.filter((c) => c !== h)
                )
              }
            />
            <Typography sx={{ flex: 1, minWidth: 0 }}>{h}</Typography>
            {i < order.length && (
              <>
                <Button
                  aria-label={'Move ' + h + ' up'}
                  sx={{ minWidth: 38 }}
                  disabled={!i}
                  onClick={() => move(i, -1)}
                >
                  ↑
                </Button>
                <Button
                  aria-label={'Move ' + h + ' down'}
                  sx={{ minWidth: 38 }}
                  disabled={i === order.length - 1}
                  onClick={() => move(i, 1)}
                >
                  ↓
                </Button>
              </>
            )}
          </Stack>
        ))}
      </Stack>
      <Button onClick={() => set(columns)}>Restore all columns</Button>
    </Box>
  );
}
