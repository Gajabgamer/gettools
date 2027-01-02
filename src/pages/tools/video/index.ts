import { tool as voicesubtitleEditor } from './subtitle-editor/meta';
import { tool as voicesubtitleGenerator } from './subtitle-generator/meta';
import { tool as voicevideoToText } from './video-to-text/meta';
import { tool as videoMergeVideo } from './merge-video/meta';
import { tool as changeSpeed } from './change-speed/meta';
import { tool as flipVideo } from './flip/meta';
import { gifTools } from './gif';
import { tool as trimVideo } from './trim/meta';
import { tool as rotateVideo } from './rotate/meta';
import { tool as compressVideo } from './compress/meta';
import { tool as loopVideo } from './loop/meta';
import { tool as cropVideo } from './crop-video/meta';
import { tool as addAudio } from './add-audio/meta';
import { tool as resizeVideo } from './resize/meta';

export const videoTools = [
  ...gifTools,
  trimVideo,
  rotateVideo,
  compressVideo,
  loopVideo,
  flipVideo,
  cropVideo,
  changeSpeed,
  videoMergeVideo,
  addAudio,
  resizeVideo,
  voicevideoToText,
  voicesubtitleGenerator,
  voicesubtitleEditor
];
