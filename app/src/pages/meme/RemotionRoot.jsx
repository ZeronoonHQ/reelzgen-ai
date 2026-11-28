import { Composition, registerRoot } from 'remotion';
import MemeVideoComposition from './MemeVideoComposition';

export const RemotionRoot = () => (
  <>
    <Composition
      id="MemeVideoComposition"
      component={MemeVideoComposition}
      durationInFrames={150}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{
        slides: [{
          imageUrl: '',
          texts: [],
          textPositions: [],
        }]
      }}
    />
  </>
);

registerRoot(RemotionRoot);
