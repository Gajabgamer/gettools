import { defineTool } from '@tools/defineTool';
import { lazy } from 'react';
export const tool = defineTool('audio', {
  i18n: {
    name: 'audio:voiceRecorder.title',
    description: 'audio:voiceRecorder.description',
    shortDescription: 'audio:voiceRecorder.shortDescription',
    userTypes: ['generalUsers', 'developers']
  },
  path: 'voice-recorder',
  icon: 'mdi:record-circle-outline',
  keywords: [
    'Voice Recorder',
    'transcribe',
    'speech',
    'voice',
    'offline',
    'dictation',
    'captions'
  ],
  component: lazy(() => import('../../../../voice/Voice'))
});
