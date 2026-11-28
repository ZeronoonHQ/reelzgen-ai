import { registerRoot } from "remotion";
import { Composition } from "remotion";
import { MemeVideo } from "./MemeVideo.js";

const RemotionRoot = () => {
    // Default props for development/preview
    const defaultMeme = {
        slides: [
            {
                imageUrl: "https://picsum.photos/1080/1920?random=1",
                texts: ["Top Text", "Bottom Text"],
                textPositions: [
                    { top: "10%", left: "90%", transform: "translate(-50%, 0)" },
                    { top: "80%", left: "90%", transform: "translate(-50%, 0)" }
                ]
            }
        ]
    };

    // Default settings
    const fps = 30;
    const durationInFrames = fps * 5; // Single slide, 5 seconds

    return (
        <Composition
            id="MemeVideo"
            component={MemeVideo}
            durationInFrames={durationInFrames}
            fps={fps}
            width={1080}
            height={1920}
            defaultProps={defaultMeme}
        />
    );
};

export { MemeVideo };
registerRoot(RemotionRoot);