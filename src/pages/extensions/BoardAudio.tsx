import {Studio} from '../../voice/Studio';
import { withActivity } from '../../components/experience/activity';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField
} from '@mui/material';
import {
  MicNoneRounded,
  StopRounded,
  UploadFileOutlined,
  GraphicEqRounded
} from '@mui/icons-material';

export function BoardAudio({
  onTranscript,
  close,
  add
}: {
  onTranscript:(text:string)=>void;
  close: () => void;
  add: (file: File) => Promise<void>;
}) {
  const [writing,showVoice]=useState(false);
  const [file, set] = useState<Blob>(),
    [url, src] = useState(''),
    [name, rename] = useState('Voice note'),
    [issue, warn] = useState(''),
    [seconds, tick] = useState(0),
    [status, change] = useState<'idle' | 'request' | 'recording' | 'saving'>(
      'idle'
    );
  const recorder = useRef<MediaRecorder>(),
    stream = useRef<MediaStream>(),
    alive = useRef(true),
    wave = useRef<HTMLCanvasElement>(null);
  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = undefined;
  }
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      stop();
    };
  }, []);
  useEffect(() => {
    if (status !== 'recording') return;
    const start = Date.now();
    const timer = setInterval(() => {
      const s = Math.floor((Date.now() - start) / 1000);
      tick(s);
      if (s >= 600 && recorder.current?.state === 'recording')
        recorder.current.stop();
    }, 400);
    return () => clearInterval(timer);
  }, [status]);
  useEffect(() => {
    if (!file) return;
    const link = URL.createObjectURL(file);
    src(link);
    let audio: AudioContext | undefined,
      disposed = false;
    async function peaks() {
      audio = new AudioContext();
      const samples = (
        await audio.decodeAudioData(await file!.arrayBuffer())
      ).getChannelData(0);
      const ctx = wave.current?.getContext('2d');
      if (!ctx || disposed) return;
      ctx.clearRect(0, 0, 540, 72);
      ctx.fillStyle = '#8174cf';
      for (let i = 0; i < 108; i++) {
        let peak = 0;
        for (
          let j = Math.floor((i * samples.length) / 108);
          j < ((i + 1) * samples.length) / 108;
          j += 5
        )
          peak = Math.max(peak, Math.abs(samples[j]));
        const h = Math.min(35, 2 + peak * 46);
        ctx.fillRect(i * 5, 36 - h, 3, h * 2);
      }
    }
    void peaks()
      .catch(() => {})
      .finally(() => audio?.close());
    return () => {
      disposed = true;
      URL.revokeObjectURL(link);
    };
  }, [file]);
  async function record() {
    change('request');
    warn('');
    try {
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        mic.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = mic;
      const rec = new MediaRecorder(mic);
      recorder.current = rec;
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = () => {
        stop();
        if (!alive.current) return;
        const blob = new Blob(chunks, { type: rec.mimeType.split(';')[0] });
        change('idle');
        if (blob.size && blob.size <= 20971520) set(blob);
        else warn('No audio saved. Try a shorter recording.');
      };
      rec.onerror = () => {
        stop();
        warn('Recording interrupted.');
        change('idle');
      };
      tick(0);
      rec.start();
      change('recording');
    } catch {
      stop();
      if (alive.current) {
        warn(
          'Microphone unavailable. Allow microphone access or choose an audio file.'
        );
        change('idle');
      }
    }
  }
  const saving = status === 'saving';
  return (
    <Dialog
      open
      onClose={() => {
        if (!saving) close();
      }}
      maxWidth={writing?"sm":"xs"}
      fullWidth
    >
      <DialogTitle>Audio note</DialogTitle>
      <DialogContent>
        {writing ? <Studio file={file} insert="Use transcript" onText={text=>{onTranscript(text);close()}}/> : <div className="bp-audio">
          {file ? (
            <>
              <TextField
                label="Name"
                size="small"
                value={name}
                onChange={(e) => rename(e.target.value)}
                inputProps={{ maxLength: 100 }}
              />
              <canvas width="540" height="72" ref={wave} />
              <audio controls src={url} />
            </>
          ) : status === 'recording' ? (
            <>
              <GraphicEqRounded />
              <b>
                {Math.floor(seconds / 60)}:
                {String(seconds % 60).padStart(2, '0')}
              </b>
              <Button
                variant="contained"
                startIcon={<StopRounded />}
                onClick={() => recorder.current?.stop()}
              >
                Stop recording
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="contained"
                disabled={status !== 'idle'}
                startIcon={<MicNoneRounded />}
                onClick={withActivity(() => record())}
              >
                Record voice note
              </Button>
              <Button
                component="label"
                disabled={status !== 'idle'}
                startIcon={<UploadFileOutlined />}
              >
                Upload audio
                <input
                  hidden
                  type="file"
                  accept="audio/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (
                      !f.type.startsWith('audio/') ||
                      !f.size ||
                      f.size > 20971520
                    ) {
                      warn('Choose an audio file up to 20 MB.');
                      return;
                    }
                    warn('');
                    rename(f.name);
                    set(f);
                  }}
                />
              </Button>
            </>
          )}
          {issue && <small role="alert">{issue}</small>}
        </div>}
      </DialogContent>
      <DialogActions>
        {file&&<Button disabled={saving} onClick={()=>showVoice(!writing)}>{writing?"Back":"Transcribe"}</Button>}
        <Button disabled={saving} onClick={close}>
          {file ? 'Discard' : 'Cancel'}
        </Button>
        {file && !writing && (
          <Button
            variant="contained"
            disabled={saving || !name.trim()}
            onClick={withActivity(async () => {
              change('saving');
              try {
                const ext = file.type.includes('mp4')
                  ? 'm4a'
                  : file.type.split('/')[1]?.split(';')[0] || 'webm';
                await add(
                  new File(
                    [file],
                    name.trim() +
                      (/\.[a-z0-9]{2,5}$/i.test(name) ? '' : '.' + ext),
                    { type: file.type }
                  )
                );
                close();
              } catch {
                change('idle');
                warn('Audio could not be saved. Try again.');
              }
            })}
          >
            Add to board
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
