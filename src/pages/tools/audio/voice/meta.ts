import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('audio', {
  i18n: {
    name: 'audio:voice.title',
    description: 'audio:voice.description',
    shortDescription: 'audio:voice.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: '/voice',
  icon: 'mdi:waveform',
  keywords: [
    'Voice Transcriber',
    'speech to text',
    'subtitles',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
