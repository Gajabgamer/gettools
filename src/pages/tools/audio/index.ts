import { tool as voice } from './voice/meta';
import { tool as voicelanguageDetector } from './language-detector/meta';
import { tool as voicevoiceRecorder } from './voice-recorder/meta';
import { tool as voicespeechToText } from './speech-to-text/meta';
import { tool as voiceaudioToText } from './audio-to-text/meta';
import { tool as audioMergeAudio } from './merge-audio/meta';
import { tool as audioTrim } from './trim/meta';
import { tool as audioChangeSpeed } from './change-speed/meta';
import { tool as audioExtractAudio } from './extract-audio/meta';
import { tool as audioLoopAudio } from './loop-audio/meta';

export const audioTools = [
  audioExtractAudio,
  audioChangeSpeed,
  audioTrim,
  audioMergeAudio,
  audioLoopAudio,
  voice,
  voiceaudioToText,
  voicespeechToText,
  voicevoiceRecorder,
  voicelanguageDetector
];
