import React, { useState } from 'react';
import { Box, Button, Stack, Typography, useTheme } from '@mui/material';
import {
  ArrowForwardRounded,
  DownloadRounded,
  ReplayRounded
} from '@mui/icons-material';
import { Helmet } from 'react-helmet';
import ToolBreadcrumb from '@components/ToolBreadcrumb';
import { buildCanonicalUrl } from 'config/siteConfig';
import { markDownload } from 'lib/extensionDownload';
import meta from '../../data/extensionManifestMeta.json';
import { createTask, today, Task } from './todo/model';
import TaskBoard from './todo/TaskBoard';

const ext = meta['to-do'];
function sample(): Task[] {
  return [
    {
      ...createTask('Plan the weekend hike', 'Personal', today()),
      starred: true,
      steps: ['Choose a trail', 'Download the map', 'Pack water'].map(
        (title, i) => ({
          id: crypto.randomUUID(),
          title,
          done: i === 0,
          spent: 0
        })
      )
    },
    createTask('Book a campsite', 'Personal', today(1))
  ];
}
export default function TodoPage() {
  const theme = useTheme();
  const [tasks, setTasks] = useState(sample),
    [version, reset] = useState(0);
  return (
    <Box
      sx={{
        maxWidth: 1100,
        mx: 'auto',
        px: { xs: 2, sm: 3, md: 4 },
        py: { xs: 3, md: 4 },
        '--hub-surface': theme.palette.background.paper,
        '--hub-border': theme.palette.divider,
        '--hub-muted': theme.palette.text.secondary
      }}
      data-todo-dark={theme.palette.mode === 'dark'}
    >
      <Helmet>
        <title>To-Do browser extension | Toolso.me Desk</title>
        <link rel="canonical" href={buildCanonicalUrl('/extensions/to-do')} />
        <meta
          name="description"
          content="Manage tasks and subtasks, start a focus timer and optionally sync across devices with Toolso.me Desk."
        />
      </Helmet>
      <ToolBreadcrumb
        items={[
          { title: 'All Tools', link: '/' },
          { title: 'Extensions', link: '/extensions' },
          { title: 'Desk', link: '/extensions/desk' },
          { title: 'To-Do' }
        ]}
      />
      <Stack
        direction="row"
        alignItems="center"
        flexWrap="wrap"
        gap={1.25}
        mt={3}
      >
        <img
          width="40"
          height="40"
          src="/images/extensions/icons/to-do.svg"
          alt=""
        />
        <Typography
          variant="h1"
          sx={{
            fontWeight: 750,
            fontSize: 'clamp(1.7rem,4vw,2.2rem)',
            letterSpacing: '-.035em'
          }}
        >
          To-Do
        </Typography>
        <Button
          href="/extensions/desk#tasks"
          endIcon={<ArrowForwardRounded />}
          sx={{ textTransform: 'none', ml: 'auto' }}
        >
          Manage my tasks
        </Button>
      </Stack>
      <Typography color="text.secondary" mt={1}>
        Plan a task, add steps and start a timer without leaving your tab. Work
        offline or sync selected tasks with Desk.
      </Typography>
      <Stack direction="row" gap={2} alignItems="center" flexWrap="wrap" my={2}>
        <Button
          variant="contained"
          startIcon={<DownloadRounded />}
          href={ext.downloadUrl}
          download={ext.zipFile}
          onClick={(e) => markDownload(e, 'product')}
          sx={{ textTransform: 'none', boxShadow: 'none' }}
        >
          Download ZIP
        </Button>
        <Typography variant="body2" color="text.secondary">
          Beta v{ext.version} · {ext.sizeLabel} · Desktop Chrome, Edge, Brave
          &amp; Arc
        </Typography>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            md: 'minmax(0,1.4fr) 1fr'
          },
          gap: 3,
          mt: 4,
          alignItems: 'start'
        }}
      >
        <Box
          component="section"
          aria-label="To-Do demo"
          sx={{
            border: 1,
            borderColor: 'divider',
            bgcolor: 'background.paper',
            borderRadius: '18px',
            p: { xs: 1.5, sm: 3 }
          }}
        >
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
          >
            <Typography variant="h6" component="h2" fontWeight={700}>
              Try To-Do
            </Typography>
            <Button
              startIcon={<ReplayRounded />}
              sx={{ textTransform: 'none' }}
              onClick={() => {
                setTasks(sample());
                reset((v) => v + 1);
              }}
            >
              Reset demo
            </Button>
          </Stack>
          <Typography color="text.secondary" variant="body2" mb={2}>
            Open the hike to see its steps. Demo changes disappear when you
            leave.
          </Typography>
          <TaskBoard
            key={version}
            tasks={tasks}
            change={async ({ task, patch, purge }) =>
              setTasks((current) => {
                const rest = current.filter((t) => t.id !== task.id);
                return purge
                  ? rest
                  : [{ ...task, ...patch, updated: Date.now() }, ...rest];
              })
            }
          />
        </Box>
        <Stack gap={1.5}>
          {[
            [
              'Install on desktop',
              'Extract the ZIP. Open your browser’s Extensions page, turn on Developer mode and choose Load unpacked. Select the toolsome-to-do folder containing manifest.json, then pin To-Do.'
            ],
            [
              'Focus on a single step',
              'Press play on a task or subtask. Choose a 25-minute Pomodoro with a 5-minute break, a custom countdown or a stopwatch. Close the popup and the timer keeps running.'
            ],
            [
              'Pick up on your phone',
              'Open Sync & settings in the extension, sign in with your Desk passkey and choose tasks to share. On your phone, open Desk with the same passkey and select To-Do.'
            ],
            [
              'Permissions',
              'Storage keeps tasks on this device. Alarms handle timers and sync retries. You can allow notifications for timers and Toolso.me access for sync.'
            ]
          ].map(([heading, text]) => (
            <div key={heading}>
              <Typography component="h2" variant="h6" fontWeight={700}>
                {heading}
              </Typography>
              <Typography variant="body2" color="text.secondary" mt={0.5}>
                {text}
              </Typography>
            </div>
          ))}
        </Stack>
      </Box>
    </Box>
  );
}
