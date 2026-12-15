import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Cover} from './cartoon/Cover';
import {Clip, sceneFrames} from './Clip';
import {FPS, clipSchema} from './schema';
import sample from '../clips/ac-cost/clip.json';

const CoverStill: React.FC<{cover?: React.ComponentProps<typeof Cover>['c']}> = ({cover}) => (cover ? <Cover c={cover} /> : null);

const Root: React.FC = () => (
  <>
  <Composition id="Cover" component={CoverStill as React.FC} defaultProps={{}} fps={FPS} width={1080} height={1920} durationInFrames={1} />
  <Composition
    id="Clip"
    component={Clip}
    defaultProps={clipSchema.parse(sample)}
    fps={FPS}
    width={1080}
    height={1920}
    durationInFrames={300}
    calculateMetadata={({props}) => {
      const clip = clipSchema.parse(props);
      return {props: clip, durationInFrames: clip.scenes.reduce((a, s) => a + sceneFrames(s), 0)};
    }}
  />
  </>
);

registerRoot(Root);
