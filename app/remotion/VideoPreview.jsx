import { Player } from '@remotion/player';
import { UGCVideo } from '../UGCVideo';

const VideoPreview = () => {
  return (
    <div>
      <h1>Preview Video</h1>
      <Player
        component={UGCVideo}
        durationInFrames={300}
        fps={30}
        compositionWidth={720}
        compositionHeight={1280}
        controls
      />
    </div>
  );
};

export default VideoPreview;
