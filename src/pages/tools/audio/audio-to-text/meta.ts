import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('audio', {
  i18n: {
    name: 'audio:audioToText.title',
    description: 'audio:audioToText.description',
    shortDescription: 'audio:audioToText.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'audio-to-text',
  icon: 'mdi:waveform',
  keywords: [
    'Audio to Text',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
