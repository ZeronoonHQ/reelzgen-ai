import React from 'react';
import { Composition } from 'remotion';
import {UGCVideo} from './UGCVideo.jsx'
import {SlideshowComposition} from './SlideshowComposition.jsx'


export const RemotionRoot = () => (
  <Composition
    id="SlideshowComposition"
    component={SlideshowComposition}
    durationInFrames={300} // Adjust duration
    fps={30}
    width={720}
    height={1280}
  />
);
