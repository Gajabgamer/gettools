import React from 'react';
import { ToolComponentProps } from '@tools/defineTool';
import OnlineClipboardPage from './index';

export function ClipboardTextEmbed(_props: ToolComponentProps) {
  return <OnlineClipboardPage embedded defaultMode="text" />;
}

export function ClipboardImageEmbed(_props: ToolComponentProps) {
  return <OnlineClipboardPage embedded defaultMode="image" />;
}

export function ClipboardEncryptedEmbed(_props: ToolComponentProps) {
  return (
    <OnlineClipboardPage
      embedded
      defaultMode="text"
      defaultEncrypt
      defaultBurn
    />
  );
}
