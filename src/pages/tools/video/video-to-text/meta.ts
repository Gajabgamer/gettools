import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('video', {
  i18n: {
    name: 'video:videoToText.title',
    description: 'video:videoToText.description',
    shortDescription: 'video:videoToText.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'video-to-text',
  icon: 'mdi:video-outline',
  keywords: [
    'Video to Text',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
